package com.prodev.dms.presentation.api;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class DrawingReviseRequest {
    @NotBlank
    private String changeType; // MAJOR or MINOR
    private String changeReason;
}
