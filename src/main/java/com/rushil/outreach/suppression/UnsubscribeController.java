package com.rushil.outreach.suppression;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/u")
@Tag(name = "Unsubscribe", description = "Public opt-out endpoint linked from every email")
public class UnsubscribeController {

    private final UnsubscribeService unsubscribeService;

    public UnsubscribeController(UnsubscribeService unsubscribeService) {
        this.unsubscribeService = unsubscribeService;
    }

    @GetMapping("/{token}")
    @Operation(summary = "Confirmation page for the link in an email (changes nothing)")
    public ResponseEntity<String> confirmPage(@PathVariable UUID token) {
        return html(HttpStatus.OK, "Unsubscribe", """
                <h1>Unsubscribe?</h1>
                <p>You'll stop receiving emails from this sender.</p>
                <form method="post" action="/u/%s">
                  <button type="submit">Unsubscribe</button>
                </form>
                """.formatted(token));
    }

    @PostMapping("/{token}")
    @Operation(summary = "Unsubscribe: confirmation button and RFC 8058 one-click")
    public ResponseEntity<String> unsubscribe(@PathVariable UUID token) {
        if (!unsubscribeService.unsubscribeByToken(token)) {
            return html(HttpStatus.NOT_FOUND, "Link not recognised", """
                    <h1>This link isn't valid</h1>
                    <p>It may have been copied incompletely. Try the unsubscribe link in the
                    original email again.</p>
                    """);
        }
        return html(HttpStatus.OK, "Unsubscribed", """
                <h1>You're unsubscribed</h1>
                <p>You won't receive any further emails from this sender.</p>
                """);
    }

    private static ResponseEntity<String> html(HttpStatus status, String title, String body) {
        return ResponseEntity.status(status)
                .contentType(MediaType.TEXT_HTML)
                .body("""
                        <!doctype html>
                        <html lang="en">
                        <head>
                          <meta charset="utf-8">
                          <meta name="viewport" content="width=device-width, initial-scale=1">
                          <title>%s</title>
                          <style>
                            body { font-family: system-ui, sans-serif; max-width: 32rem;
                                   margin: 4rem auto; padding: 0 16px; color: #1a1d23; }
                            button { padding: 10px 18px; font-size: 1rem; border: none;
                                     border-radius: 8px; background: #2f5bea; color: #fff;
                                     cursor: pointer; }
                          </style>
                        </head>
                        <body>
                        %s
                        </body>
                        </html>
                        """.formatted(title, body));
    }
}