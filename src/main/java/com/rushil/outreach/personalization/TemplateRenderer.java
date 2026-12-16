package com.rushil.outreach.personalization;

import com.rushil.outreach.lead.Lead;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

@Component
public class TemplateRenderer {

    public static final String OPENER = "personalized_opener";

    private static final Pattern HAS_BLOCK_HTML = Pattern.compile(
            "(?i)<\\s*(p|br|div|table|ul|ol|li|h[1-6]|blockquote|hr)\\b");
    private static final Pattern PARAGRAPH_BREAK = Pattern.compile("\n[ \\t]*\n\\s*");
    private static final Pattern EMPTY_PARAGRAPH = Pattern.compile("(?i)<p>\\s*</p>");

    public String renderSubject(String template, Lead lead, Map<String, String> extra) {
        return fill(template, values(lead, extra), false);
    }

    public String renderBody(String template, Lead lead, Map<String, String> extra) {
        String html = HAS_BLOCK_HTML.matcher(template).find() ? template : plainTextToHtml(template);
        String filled = fill(html, values(lead, extra), true);

        return EMPTY_PARAGRAPH.matcher(filled).replaceAll("");
    }

    static String plainTextToHtml(String text) {
        String normalized = text.replace("\r\n", "\n").replace('\r', '\n');
        StringBuilder html = new StringBuilder();
        for (String paragraph : PARAGRAPH_BREAK.split(normalized.strip())) {
            String trimmed = paragraph.strip();
            if (trimmed.isEmpty()) {
                continue;
            }
            html.append("<p>")
                    .append(HtmlUtils.htmlEscape(trimmed).replace("\n", "<br>"))
                    .append("</p>");
        }
        return html.toString();
    }

    private Map<String, String> values(Lead lead, Map<String, String> extra) {
        Map<String, String> values = new HashMap<>();
        values.put("contact_name", nullSafe(lead.getContactName()));
        values.put("company_name", nullSafe(lead.getCompanyName()));
        values.put("industry", nullSafe(lead.getIndustry()));
        values.put("city", nullSafe(lead.getCity()));
        values.put(OPENER, "");
        if (extra != null) {
            values.putAll(extra);
        }
        return values;
    }

    private String fill(String template, Map<String, String> values, boolean escapeHtml) {
        String result = template;
        for (Map.Entry<String, String> entry : values.entrySet()) {
            String value = escapeHtml ? HtmlUtils.htmlEscape(entry.getValue()) : entry.getValue();
            result = result.replace("{{" + entry.getKey() + "}}", value);
        }
        return result;
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }
}