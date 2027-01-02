package com.habeshadrive.theorytest.module.admin.api;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.reflect.Method;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Role rules on every /api/v1/admin controller. SecurityConfig already limits DATA_ENTRY by URL; these annotations
 * are the second line, so reordering the URL rules can never give content staff payments, users or settings.
 */
class AdminRoleRulesTest {

    private static final String ADMIN = "hasRole('ADMIN')";
    private static final String BOTH = "hasAnyRole('ADMIN','DATA_ENTRY')";
    private static final String CO_OWNER = "hasAnyRole('ADMIN','CO_OWNER')";
    private static final String ALL_STAFF = "hasAnyRole('ADMIN','CO_OWNER','DATA_ENTRY')";

    /** Everything a co-owner gets beyond content staff. Adding to this list is a decision, not a side effect. */
    private static final Set<String> CO_OWNER_ENDPOINTS = Set.of(
            "AdminBillingReportController.summary",
            "AdminBillingController.listPaymentsForReview", "AdminBillingController.approvePayment",
            "AdminBillingController.rejectPayment",
            "AdminPaymentSettingsController.get",
            "AdminContactThreadController.getThreadById", "AdminContactThreadController.getAllThreads",
            "AdminContactThreadController.replyToThread", "AdminContactThreadController.updateStatus",
            "AdminReferralController.partners", "AdminReferralController.partner", "AdminReferralController.create",
            "AdminReferralController.update", "AdminReferralController.status", "AdminReferralController.commissions",
            "AdminReferralController.markPaid", "AdminReferralController.cancel",
            "AdminContentController.createSign"); // hidden until an admin approves it

    /** Only these controllers let DATA_ENTRY in, and only where listed below. */
    private static final Set<String> CONTENT_STAFF_CONTROLLERS = Set.of(
            "AdminContentController", "AdminLanguageController", "AdminLicenceCategoryController");

    /** Content endpoints that stay admin-only although the content controller admits DATA_ENTRY. */
    private static final Set<String> ADMIN_ONLY_CONTENT = Set.of(
            "createTopic", "updateTopic", "deleteTopic", "createBook", "updateBook", "deleteBook",
            "deleteQuestion", "createSection", "deleteSection", "createSignCategory", "updateSignCategory", "deleteSignCategory",
            "decideSign", "deleteSign", "updateSettings", "publish", "importZip",
            "reviewSummary", "changes", "markChecked");

    private static List<Class<?>> adminControllers() throws ClassNotFoundException {
        ClassPathScanningCandidateComponentProvider scan = new ClassPathScanningCandidateComponentProvider(false);
        scan.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        List<Class<?>> out = new ArrayList<>();
        for (var bd : scan.findCandidateComponents("com.habeshadrive.theorytest")) {
            Class<?> c = Class.forName(bd.getBeanClassName());
            RequestMapping rm = c.getAnnotation(RequestMapping.class);
            if (rm != null && Arrays.stream(rm.value()).anyMatch(v -> v.startsWith("/api/v1/admin"))) {
                out.add(c);
            }
        }
        return out;
    }

    private static String rule(Method m, Class<?> c) {
        PreAuthorize p = m.getAnnotation(PreAuthorize.class);
        if (p != null) {
            return p.value();
        }
        PreAuthorize cp = c.getAnnotation(PreAuthorize.class);
        return cp == null ? null : cp.value();
    }

    private static List<Method> endpoints(Class<?> c) {
        return Arrays.stream(c.getDeclaredMethods())
                .filter(m -> Arrays.stream(m.getAnnotations()).anyMatch(a ->
                        a.annotationType().getSimpleName().endsWith("Mapping")))
                .toList();
    }

    @Test
    void everyAdminEndpointHasARoleRuleAndOnlyContentControllersAdmitDataEntry() throws Exception {
        List<Class<?>> controllers = adminControllers();
        assertThat(controllers).hasSizeGreaterThan(15);
        Set<String> coOwner = new HashSet<>();
        for (Class<?> c : controllers) {
            for (Method m : endpoints(c)) {
                String rule = rule(m, c);
                String where = c.getSimpleName() + "." + m.getName();
                assertThat(rule).as(where + " has no @PreAuthorize").isNotNull();
                if (ALL_STAFF.equals(rule)) {
                    // the issue list only; what each role may change is checked in IssueService
                    assertThat(c.getSimpleName()).as(where).isEqualTo("AdminIssueController");
                    continue;
                }
                if (CO_OWNER.equals(rule)) {
                    coOwner.add(where);
                    continue;
                }
                assertThat(rule).as(where).isIn(ADMIN, BOTH);
                if (BOTH.equals(rule)) {
                    assertThat(CONTENT_STAFF_CONTROLLERS).as(where + " admits DATA_ENTRY").contains(c.getSimpleName());
                }
            }
        }
        assertThat(coOwner).containsExactlyInAnyOrderElementsOf(CO_OWNER_ENDPOINTS);
    }

    @Test
    void paymentsBillingPackagesAndEntitlementsAreAdminOnly() throws Exception {
        for (Class<?> c : adminControllers()) {
            String n = c.getSimpleName();
            if (n.contains("Billing") || n.contains("Payment") || n.contains("Package") || n.contains("Entitlement")
                    || n.contains("User") || n.contains("SystemConfig")) {
                for (Method m : endpoints(c)) {
                    if (!CO_OWNER_ENDPOINTS.contains(n + "." + m.getName())) {
                        assertThat(rule(m, c)).as(n + "." + m.getName()).isEqualTo(ADMIN);
                    }
                }
            }
        }
    }

    @Test
    void languagesAndLicenceCategoriesAreReadOnlyForDataEntry() {
        for (Class<?> c : List.of(AdminLanguageController.class, AdminLicenceCategoryController.class)) {
            for (Method m : endpoints(c)) {
                if (BOTH.equals(rule(m, c))) {
                    assertThat(m.isAnnotationPresent(GetMapping.class)).as(c.getSimpleName() + "." + m.getName()).isTrue();
                }
            }
        }
    }

    @Test
    void structureFreeAccessReleasesImportAndTheReviewQueueAreAdminOnly() {
        Map<String, String> rules = new HashMap<>();
        for (Method m : endpoints(AdminContentController.class)) {
            rules.put(m.getName(), rule(m, AdminContentController.class));
        }
        for (String name : ADMIN_ONLY_CONTENT) {
            assertThat(rules).as(name).containsEntry(name, ADMIN);
        }
        // what content staff keep
        for (String name : List.of("updateSection", "updateSign", "createQuestion", "updateQuestion", "questionStatus",
                "uploadMedia", "history")) {
            assertThat(rules).as(name).containsEntry(name, BOTH);
        }
    }
}
