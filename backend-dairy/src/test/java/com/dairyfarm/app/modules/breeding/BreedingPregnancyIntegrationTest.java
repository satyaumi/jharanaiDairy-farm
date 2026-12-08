package com.dairyfarm.app.modules.breeding;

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
public class BreedingPregnancyIntegrationTest {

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
    private Animal cow;
    private Animal bull;

    @BeforeEach
    void setup() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        SignupRequest signup = SignupRequest.builder()
                .name("Owner " + suffix)
                .phone("+91 971" + suffix)
                .password("Pass@123")
                .farmName("Jharanai Breeding Test " + suffix)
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
                .mobileNumber("+91 972" + suffix)
                .email("bmgr_" + suffix + "@test.com")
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
                .mobileNumber("+91 973" + suffix)
                .email("bwrk_" + suffix + "@test.com")
                .passwordHash(passwordEncoder.encode("Pass@123"))
                .role(Role.WORKER)
                .build());
        workerToken = objectMapper.readTree(mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("phoneOrEmail", worker.getMobileNumber(), "password", "Pass@123"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("token").asText();

        cow = animalRepository.save(Animal.builder()
                .farm(farm)
                .earTag("J-" + suffix)
                .animalName("Cow-" + suffix)
                .breed("HF")
                .animalType(AnimalType.Lactating)
                .gender("FEMALE")
                .lifecycleStatus(LifecycleStatus.ACTIVE)
                .active(true)
                .build());

        bull = animalRepository.save(Animal.builder()
                .farm(farm)
                .earTag("B-" + suffix)
                .animalName("Bull-" + suffix)
                .breed("HF")
                .animalType(AnimalType.Calf)
                .gender("MALE")
                .lifecycleStatus(LifecycleStatus.ACTIVE)
                .active(true)
                .build());
    }

    @Test
    void testTwoStageConfirmation_277And210Calculations_CalvingAndCalfRegistration() throws Exception {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        LocalDate aiDate = today.minusDays(100);
        LocalDate expectedDelivery = aiDate.plusDays(277);
        LocalDate expectedDrying = aiDate.plusDays(210);

        // 1. Worker records AI attempt and marks SUCCESSFUL -> must stay AI_SUCCESSFUL_AWAITING_CONFIRMATION
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/ai-attempts")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDate", aiDate.toString(),
                                "bullUsed", "HULK-ST",
                                "performedBy", "Surya Behera",
                                "aiResult", "SUCCESSFUL"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.attemptNumber").value(1))
                .andExpect(jsonPath("$.data.aiResult").value("SUCCESSFUL"));

        mockMvc.perform(get("/api/breeding/animals/" + cow.getId() + "/overview")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pregnancyStatus").value("AI_SUCCESSFUL_AWAITING_CONFIRMATION"))
                .andExpect(jsonPath("$.data.confirmed").value(false))
                .andExpect(jsonPath("$.data.preliminaryExpectedDeliveryDate").value(expectedDelivery.toString()))
                .andExpect(jsonPath("$.data.preliminaryExpectedDryingDate").value(expectedDrying.toString()));

        // 2. Stage 2: Veterinary confirmation POSITIVE -> becomes PREGNANCY_CONFIRMED with 277d/210d dates
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/pregnancy-confirmation")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "confirmationDate", aiDate.plusDays(45).toString(),
                                "confirmationResult", "POSITIVE",
                                "confirmationMethod", "ULTRASOUND",
                                "confirmedBy", "Dr. Das"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PREGNANCY_CONFIRMED"));

        mockMvc.perform(get("/api/breeding/animals/" + cow.getId() + "/overview")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pregnancyStatus").value("PREGNANCY_CONFIRMED"))
                .andExpect(jsonPath("$.data.confirmed").value(true))
                .andExpect(jsonPath("$.data.expectedDeliveryDate").value(expectedDelivery.toString()))
                .andExpect(jsonPath("$.data.expectedDryingDate").value(expectedDrying.toString()))
                .andExpect(jsonPath("$.data.gestationDaysCompleted").value(100))
                .andExpect(jsonPath("$.data.remainingDays").value(177))
                .andExpect(jsonPath("$.data.pregnancyStage").value("MID"));

        // Verify visible in Herd Pregnancy Summary
        mockMvc.perform(get("/api/breeding/summary")
                        .param("filter", "PREGNANCY_CONFIRMED")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.confirmedPregnant").value(1));

        // 3. Record calving & register female newborn calf -> closes pregnancy & links mother-calf
        String calfTag = "CALF-" + UUID.randomUUID().toString().substring(0, 6);
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/calving")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "actualCalvingDate", today.toString(),
                                "calvingOutcome", "NORMAL",
                                "placentaStatus", "FELL DOWN",
                                "calfCowNumber", calfTag,
                                "calfSex", "FEMALE",
                                "registerCalf", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.calfCowNumber").value(calfTag))
                .andExpect(jsonPath("$.data.motherCowNumber").value(cow.getEarTag()));

        Animal savedCalf = animalRepository.findByFarmIdAndEarTagIgnoreCase(farm.getId(), calfTag).orElseThrow();
        assertThat(savedCalf.getMotherTag()).isEqualTo(cow.getEarTag());
        assertThat(savedCalf.getGender()).isEqualTo("FEMALE");

        mockMvc.perform(get("/api/breeding/animals/" + cow.getId() + "/overview")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.pregnancyStatus").value("CALVED_COMPLETED"))
                .andExpect(jsonPath("$.data.calvingHistory.length()").value(1))
                .andExpect(jsonPath("$.data.aiAttempts.length()").value(1));
    }

    @Test
    void testNegativeConfirmation_MultipleAiHistory_MaleGuard_AndOwnerReadOnly() throws Exception {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        // Owner CANNOT add AI attempt -> 403 Forbidden
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/ai-attempts")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDate", today.minusDays(50).toString(),
                                "aiResult", "SUCCESSFUL"
                        ))))
                .andExpect(status().isForbidden());

        // Male animal rejected -> 400 Bad Request
        mockMvc.perform(post("/api/breeding/animals/" + bull.getId() + "/ai-attempts")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDate", today.minusDays(5).toString(),
                                "aiResult", "PENDING"
                        ))))
                .andExpect(status().isBadRequest());

        // 1st AI successful, then NEGATIVE confirmation
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/ai-attempts")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDate", today.minusDays(50).toString(),
                                "bullUsed", "STURDY",
                                "aiResult", "SUCCESSFUL"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/pregnancy-confirmation")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "confirmationDate", today.minusDays(10).toString(),
                                "confirmationResult", "NEGATIVE",
                                "confirmationMethod", "VETERINARY_EXAMINATION"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PREGNANCY_NEGATIVE"));

        // 2nd AI attempt preserves 1st attempt
        mockMvc.perform(post("/api/breeding/animals/" + cow.getId() + "/ai-attempts")
                        .header("Authorization", "Bearer " + workerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDate", today.minusDays(2).toString(),
                                "bullUsed", "SNOWMAN",
                                "aiResult", "PENDING"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.attemptNumber").value(2));

        mockMvc.perform(get("/api/breeding/animals/" + cow.getId() + "/overview")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.aiAttempts.length()").value(2))
                .andExpect(jsonPath("$.data.pregnancyStatus").value("AI_PERFORMED_AWAITING_RESULT"));
    }
}
