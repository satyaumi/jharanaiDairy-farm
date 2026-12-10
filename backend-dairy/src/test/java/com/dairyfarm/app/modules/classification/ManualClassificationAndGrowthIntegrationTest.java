package com.dairyfarm.app.modules.classification;

import com.dairyfarm.app.modules.animal.model.Animal;
import com.dairyfarm.app.modules.animal.model.AnimalType;
import com.dairyfarm.app.modules.animal.model.LifecycleStatus;
import com.dairyfarm.app.modules.animal.repository.AnimalRepository;
import com.dairyfarm.app.modules.auth.dto.SignupRequest;
import com.dairyfarm.app.modules.farm.model.Farm;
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
public class ManualClassificationAndGrowthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AnimalRepository animalRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String managerToken;
    private String workerToken;
    private Farm farm;
    private Animal cowC10;
    private Animal calf101;

    @BeforeEach
    void setup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        SignupRequest signup = SignupRequest.builder()
                .name("Owner " + suffix)
                .phone("+91 961" + suffix)
                .password("Pass@123")
                .farmName("Jharanai Class Test " + suffix)
                .role(Role.OWNER)
                .build();

        MvcResult res = mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(signup)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        ownerToken = json.get("token").asText();
        UUID ownerId = UUID.fromString(json.get("user").get("id").asText());
        farm = userRepository.findById(ownerId).orElseThrow().getFarm();

        User manager = userRepository.save(User.builder()
                .farm(farm)
                .fullName("Manager " + suffix)
                .mobileNumber("+91 962" + suffix)
                .email("cmgr_" + suffix + "@test.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.MANAGER)
                .build());
        managerToken = objectMapper.readTree(mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phoneOrEmail", manager.getMobileNumber(), "password", "Pass@123"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("token").asText();

        User worker = userRepository.save(User.builder()
                .farm(farm)
                .fullName("Worker " + suffix)
                .mobileNumber("+91 963" + suffix)
                .email("cwrk_" + suffix + "@test.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.WORKER)
                .build());
        workerToken = objectMapper.readTree(mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phoneOrEmail", worker.getMobileNumber(), "password", "Pass@123"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("token").asText();

        cowC10 = animalRepository.save(Animal.builder()
                .farm(farm)
                .earTag("C-10-" + suffix)
                .animalName("Cow C-10")
                .breed("HF")
                .animalType(AnimalType.Lactating)
                .lifecycleStatus(LifecycleStatus.ACTIVE)
                .active(true)
                .build());

        calf101 = animalRepository.save(Animal.builder()
                .farm(farm)
                .earTag("CALF-" + suffix)
                .animalName("Calf 101")
                .breed("HF")
                .animalType(AnimalType.Calf)
                .gender("FEMALE")
                .lifecycleStatus(LifecycleStatus.ACTIVE)
                .active(true)
                .build());
    }

    @Test
    void testManualMilkGroup_NoAutoReassignment_PeriodicReview_AndHistoryPreserved() throws Exception {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        // 1. Assign Cow C-10 to Group B
        mockMvc.perform(post("/api/classification/animals/" + cowC10.getId() + "/milk-group")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newGroupCode", "B",
                                "reason", "Initial lactation group assignment"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.newGroupCode").value("B"));

        // 2. Record 6 L milk (which falls in Group E threshold) -> cow MUST stay in Group B (no auto-reassignment)
        mockMvc.perform(post("/api/milk")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "animalId", cowC10.getId().toString(),
                                "litres", 6.0,
                                "shift", "Morning",
                                "recordDate", today.toString()
                        ))))
                .andExpect(status().isCreated());

        Animal reloaded = animalRepository.findById(cowC10.getId()).orElseThrow();
        assertThat(reloaded.getAssignedMilkGroupCode()).isEqualTo("B");

        // 3. Configure review interval to 10 days (Manager) & complete review moving C-10 to Group C
        mockMvc.perform(put("/api/classification/review-settings")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewIntervalDays", 10))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewIntervalDays").value(10));

        mockMvc.perform(post("/api/classification/animals/" + cowC10.getId() + "/review")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "newGroupCode", "C",
                                "reason", "Production reduced following pregnancy and requires reassessment"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.assignedGroupCode").value("C"))
                .andExpect(jsonPath("$.data.groupChanged").value(true));

        // 4. Verify Group B history remains intact
        mockMvc.perform(get("/api/classification/milk-group-history")
                        .param("animalId", cowC10.getId().toString())
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].previousGroupCode").value("B"))
                .andExpect(jsonPath("$.data[0].newGroupCode").value("C"));
    }

    @Test
    void testSeparateGrowthAndWeightTracking_NoAutoStageChange_AndRBAC() throws Exception {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        // 1. Load growth stages
        MvcResult stagesRes = mockMvc.perform(get("/api/classification/growth-stages")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode stages = objectMapper.readTree(stagesRes.getResponse().getContentAsString()).get("data");
        String newbornStageId = stages.get(0).get("id").asText();
        String growing1StageId = stages.get(1).get("id").asText();

        // 2. Record initial weight 20 kg + assign Newborn Calf stage
        mockMvc.perform(post("/api/classification/animals/" + calf101.getId() + "/weight")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "measurementDate", today.minusDays(7).toString(),
                                "currentWeightKg", 20.0,
                                "growthStageId", newbornStageId
                        ))))
                .andExpect(status().isCreated());

        // 3. Record 50 kg 7 days later WITHOUT changing stage -> gain=30, ADG=4.286, stage STILL Newborn Calf
        mockMvc.perform(post("/api/classification/animals/" + calf101.getId() + "/weight")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "measurementDate", today.toString(),
                                "currentWeightKg", 50.0
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.weightDifferenceKg").value(30.0))
                .andExpect(jsonPath("$.data.daysBetween").value(7));

        mockMvc.perform(get("/api/classification/animals/" + calf101.getId() + "/growth")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentGrowthStageName").value("Newborn Calf"))
                .andExpect(jsonPath("$.data.suggestedGrowthStageName").value("Growing Stage 1"));

        // 4. Manually approve Growing Stage 1
        mockMvc.perform(post("/api/classification/animals/" + calf101.getId() + "/growth-stage")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "growthStageId", growing1StageId,
                                "reason", "Approved after 50 kg weight check"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.newStageName").value("Growing Stage 1"));

        // 5. RBAC checks: Owner 403 on all writes; Worker 403 on admin configs
        mockMvc.perform(post("/api/classification/animals/" + calf101.getId() + "/weight")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("measurementDate", today.toString(), "currentWeightKg", 55.0))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/classification/review-settings")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewIntervalDays", 7))))
                .andExpect(status().isForbidden());
    }
}
