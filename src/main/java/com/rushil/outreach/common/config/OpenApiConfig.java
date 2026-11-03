package com.rushil.outreach.common.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Contact;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(
        info = @Info(
                title = "Outreach Engine API",
                version = "1.0",
                description = "REST API for an automated B2B email outreach platform. "
                        + "Create campaigns with timed email sequences, add leads, and enroll them; "
                        + "a background scheduler sends each step on time and stops on unsubscribe. "
                        + "Authentication via JWT: register or log in at POST /api/auth/login, "
                        + "then click Authorize and paste the token.",
                contact = @Contact(name = "Rushil", url = "https://github.com/Taihounoshujin/outreach-engine")
        ),
        security = @SecurityRequirement(name = "bearerAuth")
)
@SecurityScheme(
        name = "bearerAuth",
        type = SecuritySchemeType.HTTP,
        scheme = "bearer",
        bearerFormat = "JWT",
        description = "Paste your JWT here (without the 'Bearer ' prefix; Swagger adds it automatically)"
)
public class OpenApiConfig {
}