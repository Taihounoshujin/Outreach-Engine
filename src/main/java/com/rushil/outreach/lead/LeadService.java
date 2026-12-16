package com.rushil.outreach.lead;

import com.rushil.outreach.common.exception.EmailAlreadyExistsException;
import com.rushil.outreach.common.exception.ResourceNotFoundException;
import com.rushil.outreach.common.security.CurrentUserService;
import com.rushil.outreach.lead.dto.CreateLeadRequest;
import com.rushil.outreach.lead.dto.LeadResponse;
import com.rushil.outreach.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class LeadService {

    private final LeadRepository leads;
    private final LeadMapper mapper;
    private final CurrentUserService currentUser;

    public LeadService(LeadRepository leads, LeadMapper mapper, CurrentUserService currentUser) {
        this.leads = leads;
        this.mapper = mapper;
        this.currentUser = currentUser;
    }

    @Transactional
    public LeadResponse create(CreateLeadRequest request) {
        User owner = currentUser.require();
        String email = request.email().trim().toLowerCase();

        if (leads.existsByOwnerIdAndEmail(owner.getId(), email)) {
            throw new EmailAlreadyExistsException("Lead already exists: " + email);
        }
        return mapper.toResponse(leads.save(apply(new Lead(owner, email), request)));
    }

    public static final int MAX_BATCH_SIZE = 500;

    @Transactional
    public List<LeadResponse> createBatch(List<CreateLeadRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            return List.of();
        }
        if (requests.size() > MAX_BATCH_SIZE) {
            throw new IllegalArgumentException(
                    "Too many leads in one request: " + requests.size()
                            + ". The maximum is " + MAX_BATCH_SIZE + "; split the import into smaller batches.");
        }
        User owner = currentUser.require();

        Map<String, CreateLeadRequest> byEmail = new LinkedHashMap<>();
        for (CreateLeadRequest request : requests) {
            if (request == null || request.email() == null || request.email().isBlank()) {
                continue;
            }
            byEmail.putIfAbsent(request.email().trim().toLowerCase(), request);
        }

        List<LeadResponse> created = new ArrayList<>();
        for (Map.Entry<String, CreateLeadRequest> entry : byEmail.entrySet()) {
            if (leads.existsByOwnerIdAndEmail(owner.getId(), entry.getKey())) {
                continue;
            }
            Lead lead = apply(new Lead(owner, entry.getKey()), entry.getValue());
            lead.setSource(LeadSource.CSV_IMPORT);
            created.add(mapper.toResponse(leads.save(lead)));
        }
        return created;
    }

    @Transactional(readOnly = true)
    public Page<LeadResponse> listMine(Pageable pageable) {
        return leads.findAllByOwnerId(currentUser.requireId(), pageable).map(mapper::toResponse);
    }

    @Transactional(readOnly = true)
    public LeadResponse get(UUID id) {
        return mapper.toResponse(requireOwned(id));
    }

    @Transactional
    public void delete(UUID id) {
        leads.delete(requireOwned(id));
    }

    Lead requireOwned(UUID leadId) {
        return leads.findByIdAndOwnerId(leadId, currentUser.requireId())
                .orElseThrow(() -> new ResourceNotFoundException("Lead not found: " + leadId));
    }

    private Lead apply(Lead lead, CreateLeadRequest request) {
        lead.setContactName(request.contactName());
        lead.setCompanyName(request.companyName());
        lead.setWebsite(request.website());
        lead.setIndustry(request.industry());
        lead.setCity(request.city());
        lead.setRegion(request.region());
        return lead;
    }
}