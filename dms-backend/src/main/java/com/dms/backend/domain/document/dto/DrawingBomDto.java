package com.dms.backend.domain.document.dto;

import lombok.*;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DrawingBomDto {
    private String externalItemId;
    private String itemCode;
    private String itemName;
    private String itemSource;
    private BigDecimal quantity;
    private String unit;
    private Long childDocumentId;
    private String childDocNumber;
    private String childTitle;
    private Integer level;

    public DrawingBomDto(String externalItemId, String itemCode, String itemName, String itemSource, BigDecimal quantity, String unit) {
        this.externalItemId = externalItemId;
        this.itemCode = itemCode;
        this.itemName = itemName;
        this.itemSource = itemSource;
        this.quantity = quantity;
        this.unit = unit;
        this.childDocumentId = null;
        this.childDocNumber = null;
        this.childTitle = null;
        this.level = null;
    }
}
