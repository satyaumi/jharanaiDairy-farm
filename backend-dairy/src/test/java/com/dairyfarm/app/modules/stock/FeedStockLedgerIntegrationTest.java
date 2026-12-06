package com.dairyfarm.app.modules.stock;

import com.dairyfarm.app.modules.auth.dto.SignupRequest;
import com.dairyfarm.app.modules.farm.model.Farm;
import com.dairyfarm.app.modules.feed.model.FeedItem;
import com.dairyfarm.app.modules.feed.repository.FeedItemRepository;
import com.dairyfarm.app.modules.user.model.Role;
import com.dairyfarm.app.modules.user.model.User;
import com.dairyfarm.app.modules.user.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class FeedStockLedgerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FeedItemRepository feedItemRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String managerToken;
    private String workerToken;
    private Farm farm;
    private FeedItem cornSilage;

    @BeforeEach
    void setupFarmAndRoles() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        SignupRequest signup = SignupRequest.builder()
                .name("Owner " + suffix)
                .phone("+91 981" + suffix)
                .password("Pass@123")
                .farmName("Jharanai Feed Test " + suffix)
                .role(Role.OWNER)
                .build();

        MvcResult signupRes = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(signup)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode signupJson = objectMapper.readTree(signupRes.getResponse().getContentAsString());
        ownerToken = signupJson.get("token").asText();
        UUID ownerId = UUID.fromString(signupJson.get("user").get("id").asText());
        farm = userRepository.findById(ownerId).orElseThrow().getFarm();

        User manager = userRepository.save(User.builder()
                .farm(farm)
                .fullName("Manager " + suffix)
                .mobileNumber("+91 982" + suffix)
                .email("mgr_" + suffix + "@test.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.MANAGER)
                .build());

        MvcResult mgrLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phoneOrEmail", manager.getMobileNumber(), "password", "Pass@123"))))
                .andExpect(status().isOk())
                .andReturn();
        managerToken = objectMapper.readTree(mgrLogin.getResponse().getContentAsString()).get("token").asText();

        User worker = userRepository.save(User.builder()
                .farm(farm)
                .fullName("Worker " + suffix)
                .mobileNumber("+91 983" + suffix)
                .email("wrk_" + suffix + "@test.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.WORKER)
                .build());

        MvcResult wrkLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phoneOrEmail", worker.getMobileNumber(), "password", "Pass@123"))))
                .andExpect(status().isOk())
                .andReturn();
        workerToken = objectMapper.readTree(wrkLogin.getResponse().getContentAsString()).get("token").asText();

        cornSilage = feedItemRepository.save(FeedItem.builder()
                .farm(farm)
                .localName("ମକା ସାଇଲେଜ୍")
                .englishName("Corn Silage")
                .shortName("Silage")
                .displayName("Corn Silage")
                .category("SILAGE")
                .unit("KG")
                .active(true)
                .build());
    }

    @Test
    void testStockMath_500Plus300Minus150Equals650_AndInsufficientStockRejected() throws Exception {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        // 1. Add 500 kg opening
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "OPENING",
                                "quantity", 500,
                                "unit", "KG",
                                "transactionDate", today.minusDays(2).toString()
                        ))))
                .andExpect(status().isCreated());

        // 2. Add 300 kg received
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "RECEIVED",
                                "quantity", 300,
                                "unit", "KG",
                                "transactionDate", today.minusDays(1).toString()
                        ))))
                .andExpect(status().isCreated());

        // 3. Consume 150 kg
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "CONSUMPTION",
                                "quantity", 150,
                                "unit", "KG",
                                "transactionDate", today.toString()
                        ))))
                .andExpect(status().isCreated());

        // Verify balance = 650 KG
        MvcResult balRes = mockMvc.perform(get("/api/stock")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode balances = objectMapper.readTree(balRes.getResponse().getContentAsString()).get("data");
        double currentStock = -1;
        double usedToday = -1;
        for (JsonNode b : balances) {
            if (cornSilage.getId().toString().equals(b.get("feedItemId").asText())) {
                currentStock = b.get("currentStock").asDouble();
                usedToday = b.get("usedToday").asDouble();
            }
        }
        assertThat(currentStock).isEqualTo(650.0);
        assertThat(usedToday).isEqualTo(150.0);

        // 4. Attempt to consume 700 kg (> 650 kg available) -> rejected
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "CONSUMPTION",
                                "quantity", 700,
                                "unit", "KG",
                                "transactionDate", today.toString()
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Insufficient stock")));
    }

    @Test
    void testHistoricalClosingStock_AndDateRangeReports() throws Exception {
        LocalDate day1 = LocalDate.of(2026, 12, 1);
        LocalDate day2 = LocalDate.of(2026, 12, 2);

        // Day 1: +500, -100 => closing 400
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "RECEIVED",
                                "quantity", 500,
                                "transactionDate", day1.toString()
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "CONSUMPTION",
                                "quantity", 100,
                                "transactionDate", day1.toString()
                        ))))
                .andExpect(status().isCreated());

        // Day 2: +200, -150 => opening 400, closing 450
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "RECEIVED",
                                "quantity", 200,
                                "transactionDate", day2.toString()
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "CONSUMPTION",
                                "quantity", 150,
                                "transactionDate", day2.toString()
                        ))))
                .andExpect(status().isCreated());

        // Query Day 1 historical report (must show closing=400, not 450)
        mockMvc.perform(get("/api/stock/reports")
                        .param("period", "DAILY")
                        .param("fromDate", day1.toString())
                        .param("feedItemId", cornSilage.getId().toString())
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOpeningStock").value(0))
                .andExpect(jsonPath("$.data.totalReceived").value(500))
                .andExpect(jsonPath("$.data.totalConsumed").value(100))
                .andExpect(jsonPath("$.data.totalClosingStock").value(400));

        // Query Day 2 historical report (must show opening=400, closing=450)
        mockMvc.perform(get("/api/stock/reports")
                        .param("period", "DAILY")
                        .param("fromDate", day2.toString())
                        .param("feedItemId", cornSilage.getId().toString())
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOpeningStock").value(400))
                .andExpect(jsonPath("$.data.totalReceived").value(200))
                .andExpect(jsonPath("$.data.totalConsumed").value(150))
                .andExpect(jsonPath("$.data.totalClosingStock").value(450));

        // Query Custom Range [Day 1, Day 2]
        mockMvc.perform(get("/api/stock/reports")
                        .param("period", "CUSTOM")
                        .param("fromDate", day1.toString())
                        .param("toDate", day2.toString())
                        .param("feedItemId", cornSilage.getId().toString())
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalReceived").value(700))
                .andExpect(jsonPath("$.data.totalConsumed").value(250))
                .andExpect(jsonPath("$.data.totalClosingStock").value(450));
    }

    @Test
    void testRBAC_OwnerReadOnly_WorkerConsumptionOnly_ManagerFullAccess() throws Exception {
        // Owner can view stock, reports, transactions, detail
        mockMvc.perform(get("/api/stock").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/stock/reports").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/stock/items/" + cornSilage.getId() + "/detail").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        // Owner CANNOT add stock, record usage, adjust threshold, or create feed items
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "RECEIVED",
                                "quantity", 100
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/feeding")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "feedType", "Corn Silage",
                                "quantityKg", 10
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/stock/items/" + cornSilage.getId() + "/threshold")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("minThreshold", 75))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/feed-items")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("englishName", "Soybean Meal", "localName", "Soybean"))))
                .andExpect(status().isForbidden());

        // Worker CANNOT adjust stock, change threshold, or create feed items
        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "ADJUSTMENT_OUT",
                                "quantity", 10
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/stock/transactions")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "feedItemId", cornSilage.getId().toString(),
                                "transactionType", "ADJUSTMENT_IN",
                                "quantity", 10
                        ))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/stock/items/" + cornSilage.getId() + "/threshold")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("minThreshold", 75))))
                .andExpect(status().isForbidden());

        // Manager CAN update threshold and add stock
        mockMvc.perform(put("/api/stock/items/" + cornSilage.getId() + "/threshold")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("minThreshold", 120))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.minThreshold").value(120));
    }
}
