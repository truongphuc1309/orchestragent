package com.orchestragent.architecture;

import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;

/** The layer and naming rules of .claude/rules/backend-structure.md. */
@AnalyzeClasses(packages = "com.orchestragent", importOptions = ImportOption.DoNotIncludeTests.class)
class LayerRulesTest {

    @ArchTest
    static final ArchRule layersPointInwards = layeredArchitecture()
            .consideringOnlyDependenciesInLayers()
            .withOptionalLayers(true)
            .layer("Domain").definedBy("com.orchestragent.domain..")
            .layer("Application").definedBy("com.orchestragent.application..")
            .layer("Presentation").definedBy("com.orchestragent.presentation..")
            .layer("Infrastructure").definedBy("com.orchestragent.infrastructure..")
            .whereLayer("Presentation").mayNotBeAccessedByAnyLayer()
            .whereLayer("Infrastructure").mayNotBeAccessedByAnyLayer()
            .whereLayer("Application").mayNotBeAccessedByAnyLayer()
            .whereLayer("Domain").mayOnlyBeAccessedByLayers("Application", "Presentation", "Infrastructure")
            // The one place that creates the use cases and hands them out as domain interfaces.
            .ignoreDependency(resideInAPackage("com.orchestragent.infrastructure.context.."),
                    resideInAPackage("com.orchestragent.application.."));

    @ArchTest
    static final ArchRule serviceInterfacesAreImplementedByTheApplication = classes()
            .that().implement(resideInAPackage("com.orchestragent.domain..interfaces.service.."))
            .should().resideInAPackage("com.orchestragent.application..");

    @ArchTest
    static final ArchRule repositoryAndGatewayInterfacesAreImplementedByTheInfrastructure = classes()
            .that().implement(resideInAnyPackage("com.orchestragent.domain..interfaces.repository..",
                    "com.orchestragent.domain..interfaces.gateway.."))
            .should().resideInAPackage("com.orchestragent.infrastructure..");

    @ArchTest
    static final ArchRule interfacesPackagesHoldOnlyInterfaces = classes()
            .that().resideInAPackage("com.orchestragent.domain..interfaces..").and().areTopLevelClasses()
            .should().beInterfaces()
            .andShould().resideInAnyPackage("..interfaces.service", "..interfaces.repository", "..interfaces.gateway");

    @ArchTest
    static final ArchRule repositoryImplementationsAreNamedAfterTheirInterface = classes()
            .that().implement(resideInAPackage("com.orchestragent.domain..interfaces.repository.."))
            .should(beNamedAfterTheInterfaceWithoutTheI());

    /** The suffix tells the technology: a Store is in Redis, a Repository is not. */
    @ArchTest
    static final ArchRule onlyStoresAndRedisGatewaysTalkToRedis = noClasses()
            .that().areTopLevelClasses().and().haveSimpleNameNotEndingWith("Store")
            .and().haveSimpleNameNotEndingWith("Redis")
            .and().resideOutsideOfPackage("com.orchestragent.infrastructure.config..")
            .should().dependOnClassesThat().resideInAPackage("org.springframework.data.redis..");

    @ArchTest
    static final ArchRule databaseClassesLiveInDbPackages = classes()
            .that().resideInAPackage("com.orchestragent.infrastructure.persistence..")
            .and().haveNameMatching(".*(Entity|Repository)")
            .and().doNotHaveSimpleName("BaseEntity") // the superclass every area's entities share
            .should().resideInAPackage("com.orchestragent.infrastructure.persistence.*.db");

    @ArchTest
    static final ArchRule redisStoresLiveInCachePackages = classes()
            .that().resideInAPackage("com.orchestragent.infrastructure.persistence..")
            .and().haveSimpleNameEndingWith("Store")
            .should().resideInAPackage("com.orchestragent.infrastructure.persistence.*.cache");

    @ArchTest
    static final ArchRule domainIsPlainJava = noClasses()
            .that().resideInAPackage("com.orchestragent.domain..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "org.springframework..", "jakarta.persistence..", "tools.jackson..", "com.fasterxml.jackson..")
            .allowEmptyShould(true);

    @ArchTest
    static final ArchRule applicationUsesOnlyContextAndTransactions = noClasses()
            .that().resideInAPackage("com.orchestragent.application..")
            .should().dependOnClassesThat(resideInAPackage("org.springframework..").and(not(resideInAnyPackage(
                    "org.springframework.stereotype..", "org.springframework.transaction..",
                    "org.springframework.context.."))))
            .orShould().dependOnClassesThat().resideInAnyPackage("jakarta.persistence..")
            .allowEmptyShould(true);

    @ArchTest
    static final ArchRule presentationNeverUsesDomainRepositories = noClasses()
            .that().resideInAPackage("com.orchestragent.presentation..")
            .should().dependOnClassesThat().resideInAPackage("com.orchestragent.domain..interfaces.repository..");

    @ArchTest
    static final ArchRule interfaceNamesStartWithI = classes()
            .that().areInterfaces().and().areNotAnnotations()
            .should().haveNameMatching(".*[.$]I[A-Z][A-Za-z0-9]*");

    @ArchTest
    static final ArchRule enumsLiveInEnumsPackages = classes()
            .that().areEnums()
            .should().resideInAPackage("..enums")
            .andShould().beTopLevelClasses();

    @ArchTest
    static final ArchRule exceptionsLiveInExceptionPackages = classes()
            .that().areAssignableTo(Throwable.class)
            .should().resideInAPackage("..exception")
            .andShould().haveSimpleNameEndingWith("Exception")
            .andShould().beTopLevelClasses();

    /** Two areas that need each other: one declares an interface that the other implements (IProjectCounter). */
    @ArchTest
    static final ArchRule areasOfTheDomainDoNotDependOnEachOtherInACircle = slices()
            .matching("com.orchestragent.domain.(*)..").should().beFreeOfCycles();

    @ArchTest
    static final ArchRule areasOfTheApplicationDoNotDependOnEachOtherInACircle = slices()
            .matching("com.orchestragent.(application|domain).(*)..").namingSlices("$2").should().beFreeOfCycles();

    /** What several areas use lives in shared, so shared never needs an area. */
    @ArchTest
    static final ArchRule sharedKnowsNoBusinessArea = noClasses()
            .that().resideInAnyPackage("com.orchestragent.domain.shared..", "com.orchestragent.application.shared..")
            .should().dependOnClassesThat().resideInAnyPackage(
                    "com.orchestragent.*.identity..", "com.orchestragent.*.workspace..", "com.orchestragent.*.issue..",
                    "com.orchestragent.*.agent..", "com.orchestragent.*.inbox..");

    @ArchTest
    static final ArchRule onlyTheApplicationClassInTheRootPackage = classes()
            .that().resideInAPackage("com.orchestragent")
            .should().haveSimpleName("OrchestragentApplication");

    private static ArchCondition<JavaClass> beNamedAfterTheInterfaceWithoutTheI() {
        return new ArchCondition<>("be named after the interface they implement, without the I") {
            @Override
            public void check(JavaClass type, ConditionEvents events) {
                type.getAllRawInterfaces().stream()
                        .filter(resideInAPackage("com.orchestragent.domain..interfaces.repository.."))
                        .forEach(i -> events.add(new SimpleConditionEvent(type,
                                type.getSimpleName().equals(i.getSimpleName().substring(1)),
                                type.getName() + " implements " + i.getSimpleName())));
            }
        };
    }
}
