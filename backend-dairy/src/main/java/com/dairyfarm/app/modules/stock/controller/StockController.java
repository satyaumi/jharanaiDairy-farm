package com.dairyfarm.app.modules.stock.controller;

import com.dairyfarm.app.modules.stock.dto.FeedItemDetailDto;
import com.dairyfarm.app.modules.stock.dto.FeedStockReportDto;
import com.dairyfarm.app.modules.stock.dto.StockBalanceDto;
import com.dairyfarm.app.modules.stock.dto.StockTransactionDto;
import com.dairyfarm.app.modules.stock.service.StockService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/stock")
@Tag(name = "Stock Ledger", description = "Endpoints for managing farm inventory and ledger movements")
public class StockController {

    private final StockService stockService;

    public StockController(StockService stockService) {
        this.stockService = stockService;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get current stock items with calculated balances (Opening + Added - Consumed = Current Stock)")
    public ResponseEntity<Map<String, Object>> getStock() {
        List<StockBalanceDto> items = stockService.getStockBalances();
        return ResponseEntity.ok(Map.of("success", true, "data", items));
    }

    @GetMapping("/transactions")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get stock ledger transaction history")
    public ResponseEntity<Map<String, Object>> getTransactions(
            @RequestParam(required = false) UUID stockItemId,
            @RequestParam(required = false) UUID feedItemId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String transactionType) {
        List<StockTransactionDto> list = stockService.getTransactions(stockItemId, feedItemId, fromDate, toDate,
                transactionType);
        return ResponseEntity.ok(Map.of("success", true, "data", list));
    }

    @GetMapping("/reports")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get dated feed stock & consumption report (DAILY, WEEKLY, MONTHLY, CUSTOM)")
    public ResponseEntity<Map<String, Object>> getFeedReports(
            @RequestParam(required = false, defaultValue = "DAILY") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID feedItemId,
            @RequestParam(required = false) UUID stockItemId) {
        FeedStockReportDto report = stockService.getFeedStockReport(period, fromDate, toDate, feedItemId, stockItemId);
        return ResponseEntity.ok(Map.of("success", true, "data", report));
    }

    @GetMapping("/items/{id}/detail")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get feed-wise stock & consumption detail with running ledger")
    public ResponseEntity<Map<String, Object>> getFeedItemDetail(
            @PathVariable UUID id,
            @RequestParam(required = false, defaultValue = "MONTHLY") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        FeedItemDetailDto detail = stockService.getFeedItemDetail(id, period, fromDate, toDate);
        return ResponseEntity.ok(Map.of("success", true, "data", detail));
    }

    @PutMapping("/items/{id}/threshold")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    @Operation(summary = "Configure minimum stock level threshold for low-stock alerts (Management only)")
    public ResponseEntity<Map<String, Object>> updateMinThreshold(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        Object rawVal = body.get("minThreshold") != null ? body.get("minThreshold") : body.get("minimumThreshold");
        if (rawVal == null || rawVal.toString().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "minThreshold is required"));
        }
        BigDecimal threshold = new BigDecimal(rawVal.toString().trim());
        StockBalanceDto updated = stockService.updateMinThreshold(id, threshold);
        return ResponseEntity.ok(Map.of("success", true, "data", updated, "message", "Minimum stock level updated."));
    }

    @PostMapping("/transactions")
    @PreAuthorize("hasAnyRole('MANAGER', 'WORKER', 'ADMIN')")
    @Operation(summary = "Record stock movement (RECEIVED, PURCHASE, SUPPLY, CONSUMPTION, ADJUSTMENT_IN, ADJUSTMENT_OUT)")
    public ResponseEntity<Map<String, Object>> recordTransaction(@RequestBody Map<String, Object> body) {
        String type = body.get("transactionType") != null ? body.get("transactionType").toString().trim().toUpperCase()
                : "RECEIVED";

        // Enforce strict RBAC: Workers can record feed consumption and routine feed
        // receipts,
        // but stock adjustments (ADJUSTMENT_IN/OUT, OPENING, WASTE) require Management
        // authorization.
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isManagerOrAdmin = auth != null && auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> "ROLE_MANAGER".equals(a) || "ROLE_ADMIN".equals(a));

        boolean isAdminAdjustment = "ADJUSTMENT_IN".equals(type) || "ADJUSTMENT_OUT".equals(type)
                || "OPENING".equals(type) || "WASTE".equals(type);
        if (!isManagerOrAdmin && isAdminAdjustment) {
            throw new AccessDeniedException("Stock adjustments require Management authorization.");
        }

        UUID stockItemId = null;
        if (body.get("stockItemId") != null && !body.get("stockItemId").toString().isBlank()) {
            try {
                stockItemId = UUID.fromString(body.get("stockItemId").toString().trim());
            } catch (IllegalArgumentException ignored) {
            }
        }

        UUID feedItemId = null;
        String rawFeedId = body.get("feedItemId") != null ? body.get("feedItemId").toString().trim() : null;
        if (rawFeedId != null && !rawFeedId.isBlank()) {
            try {
                feedItemId = UUID.fromString(rawFeedId);
            } catch (IllegalArgumentException ignored) {
            }
        }

        String itemName = body.get("itemName") != null ? body.get("itemName").toString().trim() : null;
        if (itemName == null || itemName.isBlank()) {
            if (body.get("feedType") != null)
                itemName = body.get("feedType").toString().trim();
            else if (body.get("feedName") != null)
                itemName = body.get("feedName").toString().trim();
            else if (body.get("name") != null)
                itemName = body.get("name").toString().trim();
        }

        if ((itemName == null || itemName.isBlank()) && rawFeedId != null) {
            if ("feed-1".equalsIgnoreCase(rawFeedId))
                itemName = "Dry Straw (Nada)";
            else if ("feed-2".equalsIgnoreCase(rawFeedId))
                itemName = "Wheat Bran (Chokada)";
            else if ("feed-3".equalsIgnoreCase(rawFeedId))
                itemName = "Green Fodder (Hybrid Napier)";
            else if ("feed-4".equalsIgnoreCase(rawFeedId))
                itemName = "Corn Silage";
            else if ("feed-5".equalsIgnoreCase(rawFeedId))
                itemName = "Mineral Mixture";
        }

        BigDecimal qty = BigDecimal.ZERO;
        if (body.get("quantity") != null) {
            qty = new BigDecimal(body.get("quantity").toString());
        }

        String unit = body.get("unit") != null ? body.get("unit").toString() : "KG";
        LocalDate date = body.get("transactionDate") != null && !body.get("transactionDate").toString().isBlank()
                ? LocalDate.parse(body.get("transactionDate").toString())
                : LocalDate.now(StockService.FARM_ZONE);
        String refType = body.get("referenceType") != null ? body.get("referenceType").toString() : "MANUAL";
        UUID refId = null;
        if (body.get("referenceId") != null && !body.get("referenceId").toString().isBlank()) {
            try {
                refId = UUID.fromString(body.get("referenceId").toString().trim());
            } catch (IllegalArgumentException ignored) {
            }
        }
        String notes = body.get("notes") != null ? body.get("notes").toString() : null;

        StockTransactionDto dto = stockService.recordTransaction(
                stockItemId, feedItemId, itemName, type, qty, unit, date, refType, refId, notes);

        return new ResponseEntity<>(Map.of(
                "success", true,
                "data", dto,
                "message", "Stock movement recorded in ledger."), HttpStatus.CREATED);
    }
}
