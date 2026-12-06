package com.dairyfarm.app.modules.stock.service;

import com.dairyfarm.app.common.context.TenantContext;
import com.dairyfarm.app.common.exception.BadRequestException;
import com.dairyfarm.app.common.exception.ResourceNotFoundException;
import com.dairyfarm.app.modules.farm.model.Farm;
import com.dairyfarm.app.modules.farm.repository.FarmRepository;
import com.dairyfarm.app.modules.feed.model.FeedItem;
import com.dairyfarm.app.modules.feed.repository.FeedItemRepository;
import com.dairyfarm.app.modules.stock.dto.FeedItemDetailDto;
import com.dairyfarm.app.modules.stock.dto.FeedStockReportDto;
import com.dairyfarm.app.modules.stock.dto.StockBalanceDto;
import com.dairyfarm.app.modules.stock.dto.StockTransactionDto;
import com.dairyfarm.app.modules.stock.model.StockItem;
import com.dairyfarm.app.modules.stock.model.StockTransaction;
import com.dairyfarm.app.modules.stock.repository.StockItemRepository;
import com.dairyfarm.app.modules.stock.repository.StockTransactionRepository;
import com.dairyfarm.app.modules.user.model.User;
import com.dairyfarm.app.modules.user.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Slf4j
@Service
public class StockService {

    public static final ZoneId FARM_ZONE = ZoneId.of("Asia/Kolkata");

    private final StockItemRepository stockItemRepository;
    private final StockTransactionRepository transactionRepository;
    private final FeedItemRepository feedItemRepository;
    private final FarmRepository farmRepository;
    private final UserRepository userRepository;

    public StockService(
            StockItemRepository stockItemRepository,
            StockTransactionRepository transactionRepository,
            FeedItemRepository feedItemRepository,
            FarmRepository farmRepository,
            UserRepository userRepository
    ) {
        this.stockItemRepository = stockItemRepository;
        this.transactionRepository = transactionRepository;
        this.feedItemRepository = feedItemRepository;
        this.farmRepository = farmRepository;
        this.userRepository = userRepository;
    }

    private UUID getTenantFarmId() {
        UUID farmId = TenantContext.getFarmId();
        if (farmId == null) {
            return UUID.fromString("a0000000-0000-0000-0000-000000000001");
        }
        return farmId;
    }

    private LocalDate todayIst() {
        return LocalDate.now(FARM_ZONE);
    }

    private boolean isIncomingType(String type) {
        if (type == null) return false;
        String t = type.toUpperCase();
        return "OPENING".equals(t) || "PURCHASE".equals(t) || "RECEIVED".equals(t)
                || "ADJUSTMENT_IN".equals(t) || "SUPPLY".equals(t) || "ADD".equals(t);
    }

    private boolean isOutgoingType(String type) {
        if (type == null) return false;
        String t = type.toUpperCase();
        return "CONSUMPTION".equals(t) || "ADJUSTMENT_OUT".equals(t)
                || "WASTE".equals(t) || "FEEDING".equals(t) || "CONSUME".equals(t);
    }

    private String computeStockStatus(BigDecimal currentStock, BigDecimal threshold) {
        if (currentStock == null || currentStock.compareTo(BigDecimal.ZERO) <= 0) {
            return "OUT_OF_STOCK";
        }
        if (threshold != null && threshold.compareTo(BigDecimal.ZERO) > 0 && currentStock.compareTo(threshold) <= 0) {
            return "LOW_STOCK";
        }
        return "AVAILABLE";
    }

    private FeedItem findMatchingFeedItem(UUID farmId, StockItem stockItem, List<FeedItem> feedItems) {
        if (stockItem.getFeedItem() != null) {
            return stockItem.getFeedItem();
        }
        String name = stockItem.getItemName() != null ? stockItem.getItemName().trim().toLowerCase() : "";
        if (name.isEmpty()) return null;
        for (FeedItem f : feedItems) {
            if (f.getDisplayName() != null && f.getDisplayName().trim().equalsIgnoreCase(name)) return f;
            if (f.getEnglishName() != null && f.getEnglishName().trim().equalsIgnoreCase(name)) return f;
            if (f.getLocalName() != null && f.getLocalName().trim().equalsIgnoreCase(name)) return f;
            if (f.getShortName() != null && name.contains(f.getShortName().trim().toLowerCase())) return f;
        }
        return null;
    }

    /**
     * Compute current stock balances strictly from the stock ledger movements.
     * Opening + Received + AdjustmentsIn - Consumed - AdjustmentsOut = Current Stock.
     */
    @Transactional(readOnly = true)
    public List<StockBalanceDto> getStockBalances() {
        UUID farmId = getTenantFarmId();
        LocalDate today = todayIst();
        List<StockItem> items = stockItemRepository.findByFarmIdAndActiveTrueOrderByItemNameAsc(farmId);
        List<FeedItem> feedItems = feedItemRepository.findByFarmIdAndActiveTrueOrderByDisplayNameAsc(farmId);
        List<StockTransaction> allTransactions = transactionRepository.findByFarmIdOrderByTransactionDateDescCreatedAtDesc(farmId);

        Map<UUID, List<StockTransaction>> txByItem = new HashMap<>();
        for (StockTransaction tx : allTransactions) {
            txByItem.computeIfAbsent(tx.getStockItem().getId(), k -> new ArrayList<>()).add(tx);
        }

        Set<UUID> coveredFeedItemIds = new HashSet<>();
        List<StockBalanceDto> results = new ArrayList<>();

        for (StockItem item : items) {
            FeedItem matchedFeed = findMatchingFeedItem(farmId, item, feedItems);
            if (matchedFeed != null) {
                coveredFeedItemIds.add(matchedFeed.getId());
            }

            List<StockTransaction> txs = txByItem.getOrDefault(item.getId(), Collections.emptyList());

            BigDecimal totalAdded = BigDecimal.ZERO;
            BigDecimal totalConsumed = BigDecimal.ZERO;
            BigDecimal usedToday = BigDecimal.ZERO;

            for (StockTransaction tx : txs) {
                String type = tx.getTransactionType() != null ? tx.getTransactionType().toUpperCase() : "";
                BigDecimal qty = tx.getQuantity() != null ? tx.getQuantity() : BigDecimal.ZERO;

                if (isIncomingType(type)) {
                    totalAdded = totalAdded.add(qty);
                } else if (isOutgoingType(type)) {
                    totalConsumed = totalConsumed.add(qty);
                    if (today.equals(tx.getTransactionDate()) && !"ADJUSTMENT_OUT".equals(type)) {
                        usedToday = usedToday.add(qty);
                    }
                }
            }

            BigDecimal currentStock = totalAdded.subtract(totalConsumed);
            if (currentStock.compareTo(BigDecimal.ZERO) < 0) {
                currentStock = BigDecimal.ZERO;
            }

            BigDecimal threshold = item.getMinThreshold() != null ? item.getMinThreshold() : BigDecimal.ZERO;
            String status = computeStockStatus(currentStock, threshold);
            boolean lowStock = "LOW_STOCK".equals(status) || "OUT_OF_STOCK".equals(status);

            double percent = 100.0;
            if (totalAdded.compareTo(BigDecimal.ZERO) > 0) {
                percent = currentStock.multiply(BigDecimal.valueOf(100))
                        .divide(totalAdded, 1, RoundingMode.HALF_UP)
                        .doubleValue();
            } else if (currentStock.compareTo(BigDecimal.ZERO) == 0) {
                percent = 0.0;
            }

            String trend = lowStock ? "low" : (percent >= 50.0 ? "optimal" : "normal");

            results.add(StockBalanceDto.builder()
                    .stockItemId(item.getId())
                    .feedItemId(matchedFeed != null ? matchedFeed.getId() : null)
                    .itemName(item.getItemName())
                    .englishName(matchedFeed != null ? matchedFeed.getEnglishName() : item.getItemName())
                    .localName(matchedFeed != null ? matchedFeed.getLocalName() : item.getItemName())
                    .displayName(matchedFeed != null ? matchedFeed.getDisplayName() : item.getItemName())
                    .category(item.getCategory())
                    .unit(item.getUnit())
                    .minThreshold(threshold)
                    .minimumThreshold(threshold)
                    .totalAdded(totalAdded)
                    .totalConsumed(totalConsumed)
                    .usedToday(usedToday)
                    .currentStock(currentStock)
                    .lowStock(lowStock)
                    .stockStatus(status)
                    .trend(trend)
                    .stockPercent(Math.min(100.0, percent))
                    .build());
        }

        // Include configured active feed items that don't have a StockItem row yet
        for (FeedItem feed : feedItems) {
            if (!coveredFeedItemIds.contains(feed.getId())) {
                BigDecimal defaultThreshold = BigDecimal.valueOf(50);
                results.add(StockBalanceDto.builder()
                        .stockItemId(null)
                        .feedItemId(feed.getId())
                        .itemName(feed.getDisplayName())
                        .englishName(feed.getEnglishName())
                        .localName(feed.getLocalName())
                        .displayName(feed.getDisplayName())
                        .category(feed.getCategory())
                        .unit(feed.getUnit())
                        .minThreshold(defaultThreshold)
                        .minimumThreshold(defaultThreshold)
                        .totalAdded(BigDecimal.ZERO)
                        .totalConsumed(BigDecimal.ZERO)
                        .usedToday(BigDecimal.ZERO)
                        .currentStock(BigDecimal.ZERO)
                        .lowStock(true)
                        .stockStatus("OUT_OF_STOCK")
                        .trend("low")
                        .stockPercent(0.0)
                        .build());
            }
        }

        return results;
    }

    @Transactional(readOnly = true)
    public List<StockTransactionDto> getTransactions(UUID stockItemId, LocalDate fromDate, LocalDate toDate) {
        return getTransactions(stockItemId, null, fromDate, toDate, null);
    }

    @Transactional(readOnly = true)
    public List<StockTransactionDto> getTransactions(
            UUID stockItemId,
            UUID feedItemId,
            LocalDate fromDate,
            LocalDate toDate,
            String transactionType
    ) {
        UUID farmId = getTenantFarmId();
        UUID resolvedStockItemId = stockItemId;
        if (resolvedStockItemId == null && feedItemId != null) {
            resolvedStockItemId = stockItemRepository.findByFarmIdAndFeedItemId(farmId, feedItemId)
                    .map(StockItem::getId)
                    .orElse(null);
            if (resolvedStockItemId == null) {
                FeedItem feed = feedItemRepository.findByIdAndFarmId(feedItemId, farmId).orElse(null);
                if (feed != null) {
                    resolvedStockItemId = stockItemRepository.findByFarmIdAndItemNameIgnoreCase(farmId, feed.getDisplayName())
                            .map(StockItem::getId)
                            .orElse(null);
                }
            }
            if (resolvedStockItemId == null) {
                return Collections.emptyList();
            }
        }

        // Compute running balance chronologically per stock item
        List<StockTransaction> chronological = resolvedStockItemId != null
                ? transactionRepository.findByFarmIdAndStockItemIdOrderByTransactionDateAscCreatedAtAsc(farmId, resolvedStockItemId)
                : transactionRepository.findByFarmIdOrderByTransactionDateAscCreatedAtAsc(farmId);

        Map<UUID, BigDecimal> runningByItem = new HashMap<>();
        List<StockTransactionDto> enriched = new ArrayList<>(chronological.size());

        for (StockTransaction tx : chronological) {
            UUID itemId = tx.getStockItem().getId();
            BigDecimal bal = runningByItem.getOrDefault(itemId, BigDecimal.ZERO);
            BigDecimal qty = tx.getQuantity() != null ? tx.getQuantity() : BigDecimal.ZERO;
            String type = tx.getTransactionType() != null ? tx.getTransactionType().toUpperCase() : "";

            if (isIncomingType(type)) {
                bal = bal.add(qty);
            } else if (isOutgoingType(type)) {
                bal = bal.subtract(qty);
                if (bal.compareTo(BigDecimal.ZERO) < 0) bal = BigDecimal.ZERO;
            }
            runningByItem.put(itemId, bal);

            boolean matchesDate = (fromDate == null || !tx.getTransactionDate().isBefore(fromDate))
                    && (toDate == null || !tx.getTransactionDate().isAfter(toDate));
            boolean matchesType = matchesTransactionTypeFilter(type, transactionType);

            if (matchesDate && matchesType) {
                enriched.add(StockTransactionDto.fromEntity(tx, bal));
            }
        }

        Collections.reverse(enriched);
        return enriched;
    }

    private boolean matchesTransactionTypeFilter(String actualType, String filterType) {
        if (filterType == null || filterType.isBlank() || "ALL".equalsIgnoreCase(filterType)) {
            return true;
        }
        String f = filterType.trim().toUpperCase();
        if ("RECEIVED".equals(f) || "ADD".equals(f)) {
            return "RECEIVED".equals(actualType) || "PURCHASE".equals(actualType) || "SUPPLY".equals(actualType) || "ADD".equals(actualType) || "OPENING".equals(actualType);
        }
        if ("CONSUMPTION".equals(f) || "USED".equals(f)) {
            return "CONSUMPTION".equals(actualType) || "FEEDING".equals(actualType) || "CONSUME".equals(actualType) || "WASTE".equals(actualType);
        }
        if ("ADJUSTMENT".equals(f)) {
            return "ADJUSTMENT_IN".equals(actualType) || "ADJUSTMENT_OUT".equals(actualType);
        }
        return actualType.equals(f);
    }

    private LocalDate[] resolveDateRange(String period, LocalDate fromDate, LocalDate toDate) {
        LocalDate today = todayIst();
        String p = period != null ? period.trim().toUpperCase() : "DAILY";
        return switch (p) {
            case "WEEKLY" -> new LocalDate[]{today.minusDays(6), today};
            case "MONTHLY" -> new LocalDate[]{today.withDayOfMonth(1), today};
            case "CUSTOM" -> {
                LocalDate start = fromDate != null ? fromDate : today.minusDays(6);
                LocalDate end = toDate != null ? toDate : today;
                if (end.isBefore(start)) {
                    throw new BadRequestException("End date cannot be before start date");
                }
                yield new LocalDate[]{start, end};
            }
            default -> {
                LocalDate day = fromDate != null ? fromDate : today;
                yield new LocalDate[]{day, day};
            }
        };
    }

    @Transactional(readOnly = true)
    public FeedStockReportDto getFeedStockReport(
            String period,
            LocalDate fromDate,
            LocalDate toDate,
            UUID feedItemId,
            UUID stockItemId
    ) {
        UUID farmId = getTenantFarmId();
        LocalDate[] range = resolveDateRange(period, fromDate, toDate);
        LocalDate start = range[0];
        LocalDate end = range[1];
        String resolvedPeriod = period != null ? period.trim().toUpperCase() : "DAILY";

        List<StockBalanceDto> balances = getStockBalances();
        List<StockTransaction> allTx = transactionRepository.findByFarmIdOrderByTransactionDateAscCreatedAtAsc(farmId);

        Map<UUID, List<StockTransaction>> txByItem = new HashMap<>();
        for (StockTransaction tx : allTx) {
            txByItem.computeIfAbsent(tx.getStockItem().getId(), k -> new ArrayList<>()).add(tx);
        }

        List<FeedStockReportDto.FeedReportItemRow> rows = new ArrayList<>();
        BigDecimal sumOpening = BigDecimal.ZERO;
        BigDecimal sumReceived = BigDecimal.ZERO;
        BigDecimal sumConsumed = BigDecimal.ZERO;
        BigDecimal sumAdjustments = BigDecimal.ZERO;
        BigDecimal sumClosing = BigDecimal.ZERO;

        for (StockBalanceDto b : balances) {
            if (feedItemId != null && !feedItemId.equals(b.getFeedItemId())) continue;
            if (stockItemId != null && !stockItemId.equals(b.getStockItemId())) continue;

            List<StockTransaction> itemTxs = b.getStockItemId() != null
                    ? txByItem.getOrDefault(b.getStockItemId(), Collections.emptyList())
                    : Collections.emptyList();

            BigDecimal opening = BigDecimal.ZERO;
            BigDecimal received = BigDecimal.ZERO;
            BigDecimal consumed = BigDecimal.ZERO;
            BigDecimal adjustments = BigDecimal.ZERO;

            for (StockTransaction tx : itemTxs) {
                LocalDate d = tx.getTransactionDate();
                String t = tx.getTransactionType() != null ? tx.getTransactionType().toUpperCase() : "";
                BigDecimal q = tx.getQuantity() != null ? tx.getQuantity() : BigDecimal.ZERO;

                if (d.isBefore(start)) {
                    if (isIncomingType(t)) opening = opening.add(q);
                    else if (isOutgoingType(t)) opening = opening.subtract(q);
                } else if (!d.isAfter(end)) {
                    if ("ADJUSTMENT_IN".equals(t)) {
                        adjustments = adjustments.add(q);
                    } else if ("ADJUSTMENT_OUT".equals(t)) {
                        adjustments = adjustments.subtract(q);
                    } else if (isIncomingType(t)) {
                        received = received.add(q);
                    } else if (isOutgoingType(t)) {
                        consumed = consumed.add(q);
                    }
                }
            }

            if (opening.compareTo(BigDecimal.ZERO) < 0) opening = BigDecimal.ZERO;
            BigDecimal closing = opening.add(received).subtract(consumed).add(adjustments);
            if (closing.compareTo(BigDecimal.ZERO) < 0) closing = BigDecimal.ZERO;

            rows.add(FeedStockReportDto.FeedReportItemRow.builder()
                    .stockItemId(b.getStockItemId())
                    .feedItemId(b.getFeedItemId())
                    .itemName(b.getItemName())
                    .englishName(b.getEnglishName())
                    .localName(b.getLocalName())
                    .unit(b.getUnit())
                    .minThreshold(b.getMinThreshold())
                    .openingStock(opening)
                    .stockReceived(received)
                    .stockConsumed(consumed)
                    .stockAdjustments(adjustments)
                    .closingStock(closing)
                    .stockStatus(computeStockStatus(closing, b.getMinThreshold()))
                    .build());

            sumOpening = sumOpening.add(opening);
            sumReceived = sumReceived.add(received);
            sumConsumed = sumConsumed.add(consumed);
            sumAdjustments = sumAdjustments.add(adjustments);
            sumClosing = sumClosing.add(closing);
        }

        return FeedStockReportDto.builder()
                .period(resolvedPeriod)
                .fromDate(start)
                .toDate(end)
                .totalOpeningStock(sumOpening)
                .totalReceived(sumReceived)
                .totalConsumed(sumConsumed)
                .totalAdjustments(sumAdjustments)
                .totalClosingStock(sumClosing)
                .items(rows)
                .build();
    }

    @Transactional(readOnly = true)
    public FeedItemDetailDto getFeedItemDetail(UUID id, String period, LocalDate fromDate, LocalDate toDate) {
        UUID farmId = getTenantFarmId();
        List<StockBalanceDto> balances = getStockBalances();
        StockBalanceDto match = balances.stream()
                .filter(b -> id.equals(b.getStockItemId()) || id.equals(b.getFeedItemId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Feed/Stock item", "id", id));

        String effectivePeriod = (period == null || period.isBlank()) ? "MONTHLY" : period;
        LocalDate[] range = resolveDateRange(effectivePeriod, fromDate, toDate);
        FeedStockReportDto report = getFeedStockReport(
                effectivePeriod, range[0], range[1], match.getFeedItemId(), match.getStockItemId());
        FeedStockReportDto.FeedReportItemRow row = report.getItems().isEmpty()
                ? null
                : report.getItems().get(0);

        List<StockTransactionDto> txs = getTransactions(
                match.getStockItemId(), match.getFeedItemId(), range[0], range[1], null);

        return FeedItemDetailDto.builder()
                .stockItemId(match.getStockItemId())
                .feedItemId(match.getFeedItemId())
                .itemName(match.getItemName())
                .englishName(match.getEnglishName())
                .localName(match.getLocalName())
                .category(match.getCategory())
                .unit(match.getUnit())
                .minThreshold(match.getMinThreshold())
                .currentAvailableStock(match.getCurrentStock())
                .stockStatus(match.getStockStatus())
                .period(effectivePeriod.toUpperCase())
                .fromDate(range[0])
                .toDate(range[1])
                .openingStock(row != null ? row.getOpeningStock() : BigDecimal.ZERO)
                .totalReceived(row != null ? row.getStockReceived() : BigDecimal.ZERO)
                .totalConsumed(row != null ? row.getStockConsumed() : BigDecimal.ZERO)
                .stockAdjustments(row != null ? row.getStockAdjustments() : BigDecimal.ZERO)
                .closingStock(row != null ? row.getClosingStock() : match.getCurrentStock())
                .transactions(txs)
                .build();
    }

    @Transactional
    public StockBalanceDto updateMinThreshold(UUID id, BigDecimal minThreshold) {
        if (minThreshold == null || minThreshold.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Minimum stock level cannot be negative");
        }
        UUID farmId = getTenantFarmId();
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        StockItem item = stockItemRepository.findByIdAndFarmId(id, farmId).orElse(null);
        if (item == null) {
            item = stockItemRepository.findByFarmIdAndFeedItemId(farmId, id).orElse(null);
        }
        if (item == null) {
            FeedItem feed = feedItemRepository.findByIdAndFarmId(id, farmId)
                    .orElseThrow(() -> new ResourceNotFoundException("Feed/Stock item", "id", id));
            item = stockItemRepository.findByFarmIdAndItemNameIgnoreCase(farmId, feed.getDisplayName()).orElse(null);
            if (item == null) {
                item = StockItem.builder()
                        .farm(farm)
                        .feedItem(feed)
                        .itemName(feed.getDisplayName())
                        .category("FEED")
                        .unit(feed.getUnit())
                        .minThreshold(minThreshold)
                        .active(true)
                        .build();
            } else if (item.getFeedItem() == null) {
                item.setFeedItem(feed);
            }
        }
        item.setMinThreshold(minThreshold);
        StockItem saved = stockItemRepository.save(item);
        UUID savedId = saved.getId();
        return getStockBalances().stream()
                .filter(b -> savedId.equals(b.getStockItemId()))
                .findFirst()
                .orElseThrow();
    }

    @Transactional(readOnly = true)
    public BigDecimal getAvailableStock(UUID farmId, UUID stockItemId) {
        List<StockTransaction> txs = transactionRepository.findByFarmIdAndStockItemIdOrderByTransactionDateDescCreatedAtDesc(farmId, stockItemId);
        BigDecimal totalAdded = BigDecimal.ZERO;
        BigDecimal totalConsumed = BigDecimal.ZERO;

        for (StockTransaction tx : txs) {
            String type = tx.getTransactionType() != null ? tx.getTransactionType().toUpperCase() : "";
            BigDecimal qty = tx.getQuantity() != null ? tx.getQuantity() : BigDecimal.ZERO;

            if (isIncomingType(type)) {
                totalAdded = totalAdded.add(qty);
            } else if (isOutgoingType(type)) {
                totalConsumed = totalConsumed.add(qty);
            }
        }

        BigDecimal balance = totalAdded.subtract(totalConsumed);
        return balance.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : balance;
    }

    /**
     * Record a stock ledger movement (OPENING, RECEIVED, CONSUMPTION, ADJUSTMENT_IN, ADJUSTMENT_OUT, WASTE).
     */
    @Transactional
    public StockTransactionDto recordTransaction(
            UUID stockItemId,
            UUID feedItemId,
            String itemName,
            String transactionType,
            BigDecimal quantity,
            String unit,
            LocalDate transactionDate,
            String referenceType,
            UUID referenceId,
            String notes
    ) {
        UUID farmId = getTenantFarmId();
        UUID currentUserId = TenantContext.getUserId();
        User currentUser = currentUserId != null ? userRepository.findById(currentUserId).orElse(null) : null;
        Farm farm = farmRepository.findById(farmId)
                .orElseThrow(() -> new ResourceNotFoundException("Farm", "id", farmId));

        if (quantity == null || quantity.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Transaction quantity must be greater than zero");
        }

        // Idempotency: prevent double-deducting or duplicate ledger entries on retries
        if (referenceId != null && referenceType != null) {
            Optional<StockTransaction> existing = transactionRepository
                    .findFirstByFarmIdAndReferenceTypeAndReferenceId(farmId, referenceType, referenceId);
            if (existing.isPresent()) {
                log.info("Stock transaction already recorded for reference {}/{}, returning existing transaction",
                        referenceType, referenceId);
                return StockTransactionDto.fromEntity(existing.get());
            }
        }

        StockItem item = null;
        if (stockItemId != null) {
            item = stockItemRepository.findByIdAndFarmIdForUpdate(stockItemId, farmId).orElse(null);
        }
        if (item == null && feedItemId != null) {
            item = stockItemRepository.findByFarmIdAndFeedItemId(farmId, feedItemId).orElse(null);
            if (item == null) {
                FeedItem feed = feedItemRepository.findByIdAndFarmId(feedItemId, farmId).orElse(null);
                if (feed != null) {
                    item = stockItemRepository.findByFarmIdAndItemNameIgnoreCase(farmId, feed.getDisplayName()).orElse(null);
                    if (item == null) {
                        item = stockItemRepository.save(StockItem.builder()
                                .farm(farm)
                                .feedItem(feed)
                                .itemName(feed.getDisplayName())
                                .category("FEED")
                                .unit(feed.getUnit())
                                .minThreshold(BigDecimal.valueOf(50))
                                .active(true)
                                .build());
                    } else if (item.getFeedItem() == null) {
                        item.setFeedItem(feed);
                        item = stockItemRepository.save(item);
                    }
                }
            }
        }
        if (item == null && itemName != null && !itemName.isBlank()) {
            item = stockItemRepository.findByFarmIdAndItemNameIgnoreCase(farmId, itemName.trim()).orElse(null);
            if (item == null) {
                List<FeedItem> feedItems = feedItemRepository.findByFarmIdAndActiveTrueOrderByDisplayNameAsc(farmId);
                FeedItem matchedFeed = null;
                for (FeedItem f : feedItems) {
                    if (f.getDisplayName().equalsIgnoreCase(itemName.trim())
                            || f.getEnglishName().equalsIgnoreCase(itemName.trim())
                            || f.getLocalName().equalsIgnoreCase(itemName.trim())) {
                        matchedFeed = f;
                        break;
                    }
                }
                if (matchedFeed != null) {
                    item = stockItemRepository.findByFarmIdAndFeedItemId(farmId, matchedFeed.getId()).orElse(null);
                }
                if (item == null) {
                    item = stockItemRepository.save(StockItem.builder()
                            .farm(farm)
                            .feedItem(matchedFeed)
                            .itemName(matchedFeed != null ? matchedFeed.getDisplayName() : itemName.trim())
                            .category("FEED")
                            .unit(unit != null ? unit : (matchedFeed != null ? matchedFeed.getUnit() : "KG"))
                            .minThreshold(BigDecimal.valueOf(50))
                            .active(true)
                            .build());
                }
            }
        }

        if (item == null) {
            List<StockItem> existing = stockItemRepository.findByFarmIdAndCategory(farmId, "FEED");
            if (!existing.isEmpty()) {
                item = existing.get(0);
            } else {
                item = stockItemRepository.save(StockItem.builder()
                        .farm(farm)
                        .itemName((itemName != null && !itemName.isBlank()) ? itemName.trim() : "Dry Straw (Nada)")
                        .category("FEED")
                        .unit(unit != null ? unit : "KG")
                        .minThreshold(BigDecimal.valueOf(50))
                        .active(true)
                        .build());
            }
        }

        // Acquire row lock on existing StockItem for concurrent deduction safety
        item = stockItemRepository.findByIdAndFarmIdForUpdate(item.getId(), farmId).orElse(item);

        // Normalize transaction type to standard ledger movement
        String rawType = transactionType != null ? transactionType.trim().toUpperCase() : "RECEIVED";
        String typeUpper = "RECEIVED";
        if ("SUPPLY".equals(rawType) || "ADD".equals(rawType) || "PURCHASE".equals(rawType) || "RECEIVED".equals(rawType)) {
            typeUpper = "RECEIVED";
        } else if ("FEEDING".equals(rawType) || "CONSUME".equals(rawType) || "CONSUMPTION".equals(rawType)) {
            typeUpper = "CONSUMPTION";
        } else if ("OPENING".equals(rawType) || "ADJUSTMENT_IN".equals(rawType) || "ADJUSTMENT_OUT".equals(rawType) || "WASTE".equals(rawType)) {
            typeUpper = rawType;
        }

        BigDecimal available = getAvailableStock(farmId, item.getId());
        if ("CONSUMPTION".equals(typeUpper) || "ADJUSTMENT_OUT".equals(typeUpper) || "WASTE".equals(typeUpper)) {
            if (available.compareTo(quantity.abs()) < 0) {
                throw new BadRequestException(String.format(
                        "Insufficient stock for %s. Current available: %s %s, requested deduction: %s %s",
                        item.getItemName(), available, item.getUnit(), quantity.abs(), item.getUnit()));
            }
        }

        String recordedByName = currentUser != null ? currentUser.getFullName() : "Farm Team";
        LocalDate effectiveDate = transactionDate != null ? transactionDate : todayIst();

        StockTransaction tx = StockTransaction.builder()
                .farm(farm)
                .stockItem(item)
                .transactionType(typeUpper)
                .quantity(quantity.abs())
                .unit(unit != null ? unit : item.getUnit())
                .transactionDate(effectiveDate)
                .referenceType(referenceType != null ? referenceType : "MANUAL")
                .referenceId(referenceId)
                .notes(notes)
                .recordedByUserId(currentUserId)
                .recordedByName(recordedByName)
                .build();

        StockTransaction saved = transactionRepository.save(tx);
        BigDecimal newBalance = isIncomingType(typeUpper)
                ? available.add(saved.getQuantity())
                : available.subtract(saved.getQuantity()).max(BigDecimal.ZERO);

        log.info("Recorded stock transaction {} ({} {} {}) for item {}",
                saved.getId(), saved.getTransactionType(), saved.getQuantity(), saved.getUnit(), item.getItemName());

        return StockTransactionDto.fromEntity(saved, newBalance);
    }
}
