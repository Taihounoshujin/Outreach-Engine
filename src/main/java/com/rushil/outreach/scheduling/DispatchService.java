package com.rushil.outreach.scheduling;

import com.rushil.outreach.campaign.SequenceStep;
import com.rushil.outreach.campaign.SequenceStepRepository;
import com.rushil.outreach.enrollment.Enrollment;
import com.rushil.outreach.enrollment.EnrollmentRepository;
import com.rushil.outreach.sending.EmailSend;
import com.rushil.outreach.sending.EmailSendRepository;
import com.rushil.outreach.sending.SendStatus;
import com.rushil.outreach.campaign.Campaign;
import com.rushil.outreach.sending.port.EmailSender;
import com.rushil.outreach.sending.port.OutboundEmail;
import com.rushil.outreach.sending.port.SendOutcome;
import com.rushil.outreach.personalization.port.ComposedEmail;
import com.rushil.outreach.personalization.port.EmailComposer;
import com.rushil.outreach.suppression.SuppressionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.time.Duration;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class DispatchService {

    private static final Logger log = LoggerFactory.getLogger(DispatchService.class);

    private final EnrollmentRepository enrollments;
    private final SequenceStepRepository steps;
    private final EmailSendRepository sends;
    private final SuppressionService suppression;
    private final EmailSender emailSender;
    private final EmailComposer composer;

    @Value("${outreach.scheduler.batch-size:50}")
    private int batchSize;

    @Value("${outreach.sending.unsubscribe-base-url}")
    private String unsubscribeBaseUrl;

    @Value("${outreach.sending.physical-address}")
    private String physicalAddress;

    public DispatchService(
            EnrollmentRepository enrollments,
            SequenceStepRepository steps,
            EmailSendRepository sends,
            SuppressionService suppression,
            EmailSender emailSender,
            EmailComposer composer) {
        this.enrollments = enrollments;
        this.steps = steps;
        this.sends = sends;
        this.suppression = suppression;
        this.emailSender = emailSender;
        this.composer = composer;
    }

    @Transactional
    public int processDueBatch() {
        List<Enrollment> due = enrollments.claimDueEnrollments(batchSize);
        int processed = 0;

        for (Enrollment enrollment : due) {
            try {
                processOne(enrollment);
                processed++;
            } catch (Exception e) {
                log.error("Failed to process enrollment {}", enrollment.getId(), e);
                enrollment.markFailed(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        }
        return processed;
    }

    private void processOne(Enrollment enrollment) {
        int nextOrder = enrollment.getCurrentStepOrder() + 1;

        Optional<SequenceStep> maybeStep = steps.findByCampaignIdAndStepOrder(
                enrollment.getCampaign().getId(), nextOrder);

        if (maybeStep.isEmpty()) {
            enrollment.complete();
            return;
        }
        SequenceStep step = maybeStep.get();

        var owner = enrollment.getCampaign().getOwner();
        String recipient = enrollment.getLead().getEmail();

        if (suppression.isSuppressed(owner.getId(), recipient)) {
            recordSkip(enrollment, step, recipient, "recipient suppressed");
            enrollment.markUnsubscribed();
            return;
        }

        Campaign campaign = enrollment.getCampaign();
        ZoneId zone = campaignZone(campaign);
        LocalDate today = LocalDate.now(zone);
        long sentToday = sends.countByEnrollmentCampaignIdAndStatusAndSentAtGreaterThanEqual(
                campaign.getId(), SendStatus.SENT, today.atStartOfDay(zone).toInstant());
        if (sentToday >= campaign.getDailyCap()) {
            enrollment.deferUntil(today.plusDays(1).atStartOfDay(zone).toInstant());
            return;
        }

        ComposedEmail composed = composer.compose(step, enrollment.getLead());
        EmailSend send = new EmailSend(enrollment, step, recipient,
                composed.subject(), composed.htmlBody());
        try {
            sends.saveAndFlush(send);
        } catch (DataIntegrityViolationException alreadySent) {
            log.warn("Step {} already dispatched for enrollment {} — skipping duplicate",
                    step.getId(), enrollment.getId());
            scheduleNext(enrollment, nextOrder);
            return;
        }

        String unsubscribeUrl = unsubscribeBaseUrl + "/" + send.getId();
        String textBody = stripHtml(send.getBody()) + textFooter(unsubscribeUrl);
        send.appendToBody(htmlFooter(unsubscribeUrl));

        SendOutcome result = emailSender.send(new OutboundEmail(
                campaign.getFromName(),
                campaign.getFromEmail(),
                recipient,
                enrollment.getLead().getContactName(),
                send.getSubject(),
                send.getBody(),
                textBody,
                Map.of(
                        "List-Unsubscribe", "<" + unsubscribeUrl + ">",
                        "List-Unsubscribe-Post", "List-Unsubscribe=One-Click")));

        if (result.accepted()) {
            send.markSent(result.providerMessageId());
            scheduleNext(enrollment, nextOrder);
        } else {
            send.markFailed(result.failureReason());
            log.warn("Send rejected for enrollment {}: {}", enrollment.getId(), result.failureReason());
        }
    }

    private void scheduleNext(Enrollment enrollment, int completedOrder) {
        Optional<SequenceStep> following = steps.findByCampaignIdAndStepOrder(
                enrollment.getCampaign().getId(), completedOrder + 1);

        if (following.isEmpty()) {
            enrollment.advanceTo(completedOrder, null);
            enrollment.complete();
            return;
        }
        Instant nextAt = Instant.now().plus(Duration.ofDays(following.get().getDelayDays()));
        enrollment.advanceTo(completedOrder, nextAt);
    }

    private void recordSkip(Enrollment enrollment, SequenceStep step, String recipient, String reason) {
        EmailSend skipped = new EmailSend(enrollment, step, recipient, "", "");
        skipped.markSkipped(reason);
        sends.save(skipped);
    }

    private String htmlFooter(String unsubscribeUrl) {
        return "<hr style=\"border:none;border-top:1px solid #ddd;margin:24px 0 12px\">"
                + "<p style=\"font-size:12px;color:#777;line-height:1.5\">"
                + HtmlUtils.htmlEscape(physicalAddress) + "<br>"
                + "Don't want these emails? <a href=\"" + HtmlUtils.htmlEscape(unsubscribeUrl)
                + "\">Unsubscribe</a>.</p>";
    }

    private String textFooter(String unsubscribeUrl) {
        return "\n\n--\n" + physicalAddress + "\nUnsubscribe: " + unsubscribeUrl;
    }

    private static ZoneId campaignZone(Campaign campaign) {
        try {
            return ZoneId.of(campaign.getTimeZone());
        } catch (DateTimeException | NullPointerException e) {
            return ZoneOffset.UTC;
        }
    }

    private String stripHtml(String html) {
        String text = html
                .replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</p\\s*>", "\n\n")
                .replaceAll("<[^>]+>", "");
        text = HtmlUtils.htmlUnescape(text);
        return text.replaceAll("[ \\t]+", " ")
                .replaceAll(" *\n *", "\n")
                .replaceAll("\n{3,}", "\n\n")
                .strip();
    }
}