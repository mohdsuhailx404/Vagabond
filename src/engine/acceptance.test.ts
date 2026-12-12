import assert from 'node:assert/strict';
import {
  EXAMPLE_ONBOARDING_ANSWERS,
  generatePersonalizedPlan,
  preparePlanChangeConfirmation,
  validateAndClassifyInputs,
} from './personalization';
import { EXERCISE_CATALOG } from './exerciseCatalog';
import { OnboardingAnswers } from './types';

function runAcceptanceTests() {
  console.log('Running PROJECT RECOMP personalization acceptance tests (A–H)...');

  // Test A — Example profile in project_recomp_personalization_context.md
  {
    const validated = validateAndClassifyInputs(EXAMPLE_ONBOARDING_ANSWERS, 'user-example');
    assert.equal(validated.missingCritical.length, 0);
    assert.equal(validated.profile.age.provenance, 'user_reported');
    assert.equal(validated.profile.activityLevel.provenance, 'user_estimated');

    const plan = generatePersonalizedPlan(EXAMPLE_ONBOARDING_ANSWERS, { userId: 'user-example' });
    assert.equal(plan.trainingDaysCount, 5, 'Test A: Expected 5-day gym split');
    assert.equal(plan.optionalActivityDay, true, 'Test A: Expected optional 6th activity day');
    assert.ok(plan.trainingSplitName.includes('5-Day Hybrid'), 'Test A: Expected 5-day hybrid split');
    assert.ok(
      plan.weeklySchedule.some((d) => d.dayOfWeek === 'friday' && d.title.includes('Chest + Shoulders')),
      'Test A: Expected Chest + Shoulders emphasis on Friday'
    );
    assert.equal(plan.nutrition.calorieStatus, 'estimate_to_be_validated', 'Test A: Calorie estimate must be provisional');
    assert.ok(
      plan.nutrition.calorieTargetMin >= 2100 && plan.nutrition.calorieTargetMax <= 2400,
      `Test A: Expected ~2200-2300 kcal range, got ${plan.nutrition.calorieTargetMin}-${plan.nutrition.calorieTargetMax}`
    );
    assert.equal(plan.nutrition.supplementPreference, 'food_only', 'Test A: Food-first nutrition');
    assert.equal(plan.onboardingRamp.needed, true, 'Test A: 4-week return-to-training ramp expected');
    assert.equal(plan.onboardingRamp.weeks.length, 4);
    console.log('✓ Test A passed (Example profile)');
  }

  // Test B — Beginner with 3 available days
  {
    const beginnerAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      experienceLevel: 'beginner',
      recentBreakWeeks: 0,
      realisticDaysPerWeek: 3,
      optionalExtraActivityDay: false,
      priorityMuscles: ['balanced'],
      sessionDurationMinutes: 45,
    };
    const plan = generatePersonalizedPlan(beginnerAnswers, { userId: 'user-b' });
    assert.equal(plan.trainingDaysCount, 3, 'Test B: Expected 3 training days');
    assert.ok(plan.trainingSplitName.includes('Full Body'), 'Test B: Expected Full Body programme');
    const gymDays = plan.weeklySchedule.filter((d) => d.type === 'gym');
    assert.equal(gymDays.length, 3);
    assert.ok(
      gymDays.every((d) => d.exercises.every((e) => e.sets <= 2 && e.rirTarget === '2–3 RIR')),
      'Test B: Conservative starting volume (<=2 sets) & 2-3 RIR expected'
    );
    console.log('✓ Test B passed (Beginner 3-day Full Body)');
  }

  // Test C — Intermediate with 4 days
  {
    const fourDayAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      experienceLevel: 'intermediate',
      recentBreakWeeks: 0,
      realisticDaysPerWeek: 4,
    };
    const plan = generatePersonalizedPlan(fourDayAnswers, { userId: 'user-c' });
    assert.equal(plan.trainingDaysCount, 4);
    assert.ok(plan.trainingSplitName.includes('Upper / Lower'), 'Test C: Expected 4-day Upper/Lower');
    assert.equal(plan.weeklySchedule.filter((d) => d.type === 'gym').length, 4);
    console.log('✓ Test C passed (Intermediate 4-day Upper/Lower)');
  }

  // Test D — Home user without equipment
  {
    const homeBwAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      trainingLocation: 'home_bodyweight',
      availableEquipment: ['bodyweight'],
      realisticDaysPerWeek: 4,
    };
    const plan = generatePersonalizedPlan(homeBwAnswers, { userId: 'user-d' });
    const catalogMap = new Map(EXERCISE_CATALOG.map((e) => [e.id, e]));
    const allAssigned = plan.weeklySchedule.flatMap((d) => d.exercises);
    assert.ok(allAssigned.length > 0, 'Test D: Exercises must still be generated for bodyweight user');
    for (const ex of allAssigned) {
      const cat = catalogMap.get(ex.exerciseId);
      assert.ok(cat, `Unknown exercise ${ex.exerciseId}`);
      assert.deepEqual(cat.requiredEquipment, ['bodyweight'], `Test D: Non-bodyweight exercise prescribed: ${ex.name}`);
    }
    console.log('✓ Test D passed (Home user without equipment)');
  }

  // Test E — User with reported injury (knee + shoulder pain)
  {
    const injuredAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      injuries: ['knee_pain', 'shoulder_pain'],
      injuryDetails: 'Right anterior knee ache on deep squats and front shoulder pinch overhead.',
    };
    const plan = generatePersonalizedPlan(injuredAnswers, { userId: 'user-e' });
    const catalogMap = new Map(EXERCISE_CATALOG.map((e) => [e.id, e]));
    const allAssigned = plan.weeklySchedule.flatMap((d) => d.exercises);
    for (const ex of allAssigned) {
      const cat = catalogMap.get(ex.exerciseId);
      assert.ok(cat);
      assert.equal(cat.cautionInjuries.includes('knee_pain'), false, `Test E: Prescribed knee-aggravating ${ex.name}`);
      assert.equal(cat.cautionInjuries.includes('shoulder_pain'), false, `Test E: Prescribed shoulder-aggravating ${ex.name}`);
    }
    assert.ok(plan.safetyNotices.length > 0, 'Test E: Safety notice expected');
    assert.ok(plan.clarifyingQuestions.length > 0, 'Test E: Clarifying follow-up questions expected');
    console.log('✓ Test E passed (Reported injury filtering & safety notice)');
  }

  // Test F — Vegetarian user with tight food budget
  {
    const vegAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      dietaryPattern: 'vegetarian',
      foodBudget: 'tight',
      eggsAvailable: false,
      chickenOrMeatFrequency: 'never',
    };
    const plan = generatePersonalizedPlan(vegAnswers, { userId: 'user-f' });
    const allSuggestedFoodIds = plan.nutrition.mealSuggestions.flatMap((m) => m.items.map((i) => i.foodId));
    assert.equal(allSuggestedFoodIds.includes('food-whole-egg'), false, 'Test F: Must not require eggs for vegetarian');
    assert.equal(allSuggestedFoodIds.includes('food-chicken-breast-raw'), false, 'Test F: Must not include chicken');
    assert.equal(allSuggestedFoodIds.includes('food-chicken-breast-cooked'), false, 'Test F: Must not include chicken');
    assert.equal(allSuggestedFoodIds.includes('food-fish-cooked'), false, 'Test F: Must not include fish');
    assert.ok(allSuggestedFoodIds.includes('food-soy-chunks-dry'), 'Test F: Should include affordable vegetarian protein (soy chunks)');
    console.log('✓ Test F passed (Vegetarian tight budget)');
  }

  // Test G — Low sleep and high work stress
  {
    const stressedAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      realisticDaysPerWeek: 6,
      sleepBracket: '5_to_6',
      highWorkStress: true,
    };
    const plan = generatePersonalizedPlan(stressedAnswers, { userId: 'user-g' });
    assert.ok(plan.trainingDaysCount <= 4, `Test G: Should cap hard gym sessions <=4 under low sleep & high stress, got ${plan.trainingDaysCount}`);
    assert.equal(plan.recoveryPlan.stressVolumeCapApplied, true);
    console.log('✓ Test G passed (Low sleep & high work stress volume cap)');
  }

  // Test H — User changes their goal (confirmation & plan history)
  {
    const initialPlan = generatePersonalizedPlan(EXAMPLE_ONBOARDING_ANSWERS, {
      userId: 'user-h',
      versionNumber: 1,
    });
    const nextAnswers: OnboardingAnswers = {
      ...EXAMPLE_ONBOARDING_ANSWERS,
      primaryGoal: 'fat_loss',
      realisticDaysPerWeek: 4,
    };
    const updateProposal = preparePlanChangeConfirmation({
      userId: 'user-h',
      currentPlan: initialPlan,
      nextAnswers,
      reason: 'User switched primary goal from body recomposition to fat loss (4 days/week).',
      triggeringData: 'Onboarding preference update',
    });
    assert.equal(updateProposal.proposedPlan.versionNumber, 2);
    assert.equal(updateProposal.historyEntry.userApproved, false, 'Test H: Must require explicit user approval');
    assert.ok(updateProposal.summaryChanges.length >= 2);
    assert.ok(
      updateProposal.proposedPlan.nutrition.calorieTargetMax < initialPlan.nutrition.calorieTargetMax,
      'Test H: Fat loss calorie target should be lower than recomposition'
    );
    console.log('✓ Test H passed (Goal change recalculation & confirmation guard)');
  }

  console.log('ALL 8 PERSONALIZATION ACCEPTANCE TESTS PASSED.');
}

runAcceptanceTests();
