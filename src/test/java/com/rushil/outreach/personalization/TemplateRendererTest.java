package com.rushil.outreach.personalization;

import com.rushil.outreach.lead.Lead;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class TemplateRendererTest {

    private final TemplateRenderer renderer = new TemplateRenderer();
    private Lead lead;

    @BeforeEach
    void setUp() {
        lead = new Lead(null, "dana@beacon.example");
        lead.setContactName("Dana");
        lead.setCompanyName("Beacon Heating & Air");
        lead.setIndustry("HVAC");
    }

    @Test
    void plainTextBecomesParagraphsAndLineBreaks() {
        String body = "Hi {{contact_name}},\n\nI help {{industry}} firms.\nOne more line.\n\nBest,\nRushil";

        assertThat(renderer.renderBody(body, lead, Map.of())).isEqualTo(
                "<p>Hi Dana,</p><p>I help HVAC firms.<br>One more line.</p><p>Best,<br>Rushil</p>");
    }

    @Test
    void windowsLineEndingsAreNotMistakenForBlankLines() {
        assertThat(renderer.renderBody("A\r\n\r\nB\r\nC", lead, Map.of()))
                .isEqualTo("<p>A</p><p>B<br>C</p>");
    }

    @Test
    void emptyOpenerLeavesNoBlankParagraph() {
        String body = "Hi {{contact_name}},\n\n{{personalized_opener}}\n\nPitch.";

        assertThat(renderer.renderBody(body, lead, Map.of())).isEqualTo("<p>Hi Dana,</p><p>Pitch.</p>");
        assertThat(renderer.renderBody(body, lead, Map.of(TemplateRenderer.OPENER, "Saw your work.")))
                .isEqualTo("<p>Hi Dana,</p><p>Saw your work.</p><p>Pitch.</p>");
    }

    @Test
    void plainTextIsEscapedAndHtmlTemplatesAreLeftAlone() {
        assertThat(renderer.renderBody("Q&A for {{company_name}}", lead, Map.of()))
                .isEqualTo("<p>Q&amp;A for Beacon Heating &amp; Air</p>");
        assertThat(renderer.renderBody("<p>Hi {{contact_name}}</p>", lead, Map.of()))
                .isEqualTo("<p>Hi Dana</p>");
    }
}