package com.dairyfarm.app.modules.stock.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeedItemDetailDto {
    private UUID stockItemId;
    private UUID feedItemId;
    private String itemName;
    private String englishName;
    private String localName;
    private String category;
    private String unit;
    private BigDecimal minThreshold;
    private BigDecimal currentAvailableStock;
    private String stockStatus;
    private String period;
    private LocalDate fromDate;
    private LocalDate toDate;
    private BigDecimal openingStock;
    private BigDecimal totalReceived;
    private BigDecimal totalConsumed;
    private BigDecimal stockAdjustments;
    private BigDecimal closingStock;
    private List<StockTransactionDto> transactions;
}
