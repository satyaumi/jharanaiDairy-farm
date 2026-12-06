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
public class FeedStockReportDto {
    private String period; // DAILY, WEEKLY, MONTHLY, CUSTOM
    private LocalDate fromDate;
    private LocalDate toDate;
    private BigDecimal totalOpeningStock;
    private BigDecimal totalReceived;
    private BigDecimal totalConsumed;
    private BigDecimal totalAdjustments;
    private BigDecimal totalClosingStock;
    private List<FeedReportItemRow> items;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FeedReportItemRow {
        private UUID stockItemId;
        private UUID feedItemId;
        private String itemName;
        private String englishName;
        private String localName;
        private String unit;
        private BigDecimal minThreshold;
        private BigDecimal openingStock;
        private BigDecimal stockReceived;
        private BigDecimal stockConsumed;
        private BigDecimal stockAdjustments;
        private BigDecimal closingStock;
        private String stockStatus; // AVAILABLE, LOW_STOCK, OUT_OF_STOCK
    }
}
