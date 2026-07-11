package com.prodev.dms.presentation.api;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class DrawingRegisterRequest {
    @NotBlank(message = "품번은 필수입니다.")
    private String partNo;
    
    @NotBlank(message = "품명은 필수입니다.")
    private String partName;
    
    @NotBlank(message = "기종은 필수입니다.")
    private String modelGroup;
    
    @NotBlank(message = "도면 구분(DEV/PROD)은 필수입니다.")
    private String drawingType;
}
