'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useVagabond } from '@/context/VagabondContext';
import {
  EXAMPLE_ONBOARDING_ANSWERS,
  generatePersonalizedPlan,
  inferEquipmentFromLocation,
  preparePlanChangeConfirmation,
  validateAndClassifyInputs,
} from '@/engine/personalization';
import {
  ActivityLevelOption,
  DietaryPatternOption,
  EquipmentKey,
  ExperienceLevelOption,
  FoodBudgetOption,
  InjuryTag,
  MusclePriorityOption,
  OnboardingAnswers,
  PhysiologicalSex,
  PhysiquePreferenceOption,
  PrimaryGoalOption,
  SleepDurationBracket,
  TrainingLocationOption,
} from '@/engine/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  ProgressBar,
  Select,
  Switch,
  Textarea,
} from '@/components/ui/primitives';
import { VagabondWordmark } from '@/components/VagabondLogo';

const BLANK_ANSWERS: OnboardingAnswers = {
  schemaVersion: 1,
  answeredAt: '',
  displayName: '',
  age: null,
  sexForCalculation: 'prefer_not_to_say',
  heightCm: null,
  weightKg: null,
  waistIn: null,
  primaryGoal: 'general_health',
  secondaryGoals: [],
  physiquePreference: 'not_sure',
  priorityMuscles: ['balanced'],
  weakAreaNote: '',
  experienceLevel: 'beginner',
  currentlyExercising: 'not_sure',
  currentSessionsPerWeek: 0,
  recentBreakWeeks: 0,
  previousSplit: '',
  trainingLocation: 'commercial_gym',
  availableEquipment: ['bodyweight', 'machines', 'cables', 'dumbbells', 'barbell_rack', 'pullup_bar', 'bench'],
  realisticDaysPerWeek: 3,
  optionalExtraActivityDay: false,
  sessionDurationMinutes: 45,
  preferredWorkoutTime: '18:00',
  injuries: ['none'],
  injuryDetails: '',
  activityLevel: 'lightly_active',
  dailyWalkingHabitMinutes: 20,
  sleepBracket: '7_to_8',
  highWorkStress: false,
  dietaryPattern: 'vegetarian',
  allergiesOrAvoided: '',
  foodBudget: 'moderate',
  eggsAvailable: false,
  chickenOrMeatFrequency: 'never',
  supplementPreference: 'food_only',
  mealsPerDay: 4,
  photoStorageConsent: false,
};

const STEPS = [
  'Basic Profile',
  'Goals & Priorities',
  'Training History',
  'Location & Schedule',
  'Health & Recovery',
  'Diet & Privacy',
  'Review & Confirm Plan',
];

export default function OnboardingPage() {
  const { activeAccount, onboardingAnswers, activePlan, applyPersonalizedPlan } = useVagabond();
  return (
    <OnboardingWizard
      key={`${activeAccount.id}-${onboardingAnswers?.answeredAt ?? 'new'}`}
      activeAccount={activeAccount}
      onboardingAnswers={onboardingAnswers}
      activePlan={activePlan}
      applyPersonalizedPlan={applyPersonalizedPlan}
    />
  );
}

function OnboardingWizard({
  activeAccount,
  onboardingAnswers,
  activePlan,
  applyPersonalizedPlan,
}: {
  activeAccount: ReturnType<typeof useVagabond>['activeAccount'];
  onboardingAnswers: ReturnType<typeof useVagabond>['onboardingAnswers'];
  activePlan: ReturnType<typeof useVagabond>['activePlan'];
  applyPersonalizedPlan: ReturnType<typeof useVagabond>['applyPersonalizedPlan'];
}) {
  const router = useRouter();
  const draftKey = `vagabond_onboarding_draft_${activeAccount.id}`;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>(() => {
    if (typeof window !== 'undefined') {
      const rawDraft = window.localStorage.getItem(draftKey);
      if (rawDraft) {
        try {
          return JSON.parse(rawDraft) as OnboardingAnswers;
        } catch {
          // ignore bad draft
        }
      }
    }
    if (onboardingAnswers) return onboardingAnswers;
    return {
      ...BLANK_ANSWERS,
      displayName: activeAccount.isExampleFixture ? '' : activeAccount.displayName,
    };
  });
  const [savedToast, setSavedToast] = useState('');
  const [confirmOverwriteChecked, setConfirmOverwriteChecked] = useState(false);

  const saveDraft = () => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(draftKey, JSON.stringify(answers));
    setSavedToast('Progress saved — you can return anytime.');
    setTimeout(() => setSavedToast(''), 2500);
  };

  const toggleArrayItem = <T extends string>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const handleLocationChange = (loc: TrainingLocationOption) => {
    const inferred = inferEquipmentFromLocation({ ...answers, availableEquipment: [], trainingLocation: loc });
    setAnswers((prev) => ({
      ...prev,
      trainingLocation: loc,
      availableEquipment: inferred,
    }));
  };

  const validation = useMemo(
    () => validateAndClassifyInputs(answers, activeAccount.id),
    [answers, activeAccount.id]
  );

  const previewPlan = useMemo(
    () =>
      generatePersonalizedPlan(answers, {
        userId: activeAccount.id,
        versionNumber: activePlan ? activePlan.versionNumber + 1 : 1,
      }),
    [answers, activeAccount.id, activePlan]
  );

  const changeProposal = useMemo(() => {
    if (!activePlan) return null;
    return preparePlanChangeConfirmation({
      userId: activeAccount.id,
      currentPlan: activePlan,
      nextAnswers: answers,
      reason: 'User updated onboarding answers / preferences',
      triggeringData: 'Onboarding wizard revision',
    });
  }, [activePlan, activeAccount.id, answers]);

  const handleConfirmAndActivate = async () => {
    if (activePlan && !confirmOverwriteChecked) return;
    const stampedAnswers: OnboardingAnswers = {
      ...answers,
      answeredAt: new Date().toISOString(),
    };
    const { profile: fitnessProfile } = validateAndClassifyInputs(stampedAnswers, activeAccount.id);

    if (changeProposal) {
      await applyPersonalizedPlan({
        answers: stampedAnswers,
        fitnessProfile,
        newPlan: changeProposal.proposedPlan,
        adjustmentEntry: changeProposal.historyEntry,
      });
    } else {
      await applyPersonalizedPlan({
        answers: stampedAnswers,
        fitnessProfile,
        newPlan: previewPlan,
      });
    }

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(draftKey);
    }
    router.push('/goals');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="rounded-2xl border border-[#384833] bg-[#15221a] bg-topo-strip p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-[#f2ede1]">
        <div className="space-y-2">
          <VagabondWordmark compact className="[&>div:last-child>div:first-child]:!text-[#e5dcc5]" />
          <div className="font-display text-2xl sm:text-3xl tracking-wide text-[#f2ede1] leading-none pt-1">
            TRAIN SMART. RECOMP BETTER.
          </div>
          <p className="text-xs text-[#b1b5a8]">
            More than a fitness app — a journey. Your individualized plan is built directly from your answers.
          </p>
        </div>
        <div className="text-[10px] tracking-[0.22em] uppercase text-[#c8ae6d] shrink-0">
          Train · Track · Transform
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="accent">Step {step + 1} of {STEPS.length}</Badge>
            <span className="text-xs text-[var(--text-muted)]">{activeAccount.displayName}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight mt-1">
            Personalize Your Fitness Plan
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Every recommendation is generated from your own answers — skip nonessential items or choose &quot;not sure&quot; anytime.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setAnswers(EXAMPLE_ONBOARDING_ANSWERS);
              setStep(6);
            }}
            title="Populate with the example profile test fixture"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Load Example Fixture
          </Button>
          <Button size="sm" variant="secondary" onClick={saveDraft}>
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </Button>
        </div>
      </div>

      <ProgressBar value={step + 1} max={STEPS.length} />

      {savedToast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
          {savedToast}
        </div>
      )}

      {/* STEP 0: BASIC PROFILE */}
      {step === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>A. Basic Profile</CardTitle>
            <CardDescription>
              Used only to tailor starting volume and provisional energy estimates. We never assume age or identity.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="ob-name">Your Name / Profile Label</Label>
              <Input
                id="ob-name"
                placeholder="e.g., Arjun"
                value={answers.displayName ?? ''}
                onChange={(e) => setAnswers({ ...answers, displayName: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-age">How old are you? (optional)</Label>
                <Input
                  id="ob-age"
                  type="number"
                  min="13"
                  max="100"
                  placeholder="Age in years"
                  value={answers.age ?? ''}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      age: e.target.value ? parseInt(e.target.value, 10) : null,
                    })
                  }
                />
              </div>

              <div>
                <Label htmlFor="ob-sex">
                  Sex for calorie-estimation equations
                </Label>
                <Select
                  id="ob-sex"
                  value={answers.sexForCalculation}
                  onChange={(e) =>
                    setAnswers({ ...answers, sexForCalculation: e.target.value as PhysiologicalSex })
                  }
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="prefer_not_to_say">Prefer not to say / Use neutral estimate</option>
                </Select>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Some BMR formulas use sex constants; neutral uses the midpoint and never infers identity.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="ob-height">Height (cm)</Label>
                <Input
                  id="ob-height"
                  type="number"
                  step="0.5"
                  placeholder="e.g. 170"
                  value={answers.heightCm ?? ''}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      heightCm: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="ob-weight">Current Weight (kg)</Label>
                <Input
                  id="ob-weight"
                  type="number"
                  step="0.1"
                  placeholder="e.g. 68"
                  value={answers.weightKg ?? ''}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      weightKg: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="ob-waist">Waist (inches, optional)</Label>
                <Input
                  id="ob-waist"
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  value={answers.waistIn ?? ''}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      waistIn: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 1: GOALS & PRIORITIES */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>B. Goals &amp; Physique Preferences</CardTitle>
            <CardDescription>
              Helps shape split priority and initial calorie strategy without promising guaranteed appearance outcomes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-goal">Primary Fitness Goal</Label>
                <Select
                  id="ob-goal"
                  value={answers.primaryGoal}
                  onChange={(e) =>
                    setAnswers({ ...answers, primaryGoal: e.target.value as PrimaryGoalOption })
                  }
                >
                  <option value="body_recomposition">Body recomposition (build muscle + lose fat)</option>
                  <option value="muscle_building">Muscle building / hypertrophy</option>
                  <option value="fat_loss">Fat loss</option>
                  <option value="strength_development">Strength development</option>
                  <option value="cardiovascular_fitness">Cardiovascular fitness / stamina</option>
                  <option value="general_health">General health and fitness</option>
                  <option value="sport_specific">Sport-specific performance</option>
                  <option value="mobility_functional">Mobility / functional fitness</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-physique">Desired Outcome / Preference</Label>
                <Select
                  id="ob-physique"
                  value={answers.physiquePreference}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      physiquePreference: e.target.value as PhysiquePreferenceOption,
                    })
                  }
                >
                  <option value="lean_athletic">Lean and athletic</option>
                  <option value="muscular_larger">Muscular / larger</option>
                  <option value="slimmer_defined">Slimmer with visible definition</option>
                  <option value="strength_focused">Strength-focused</option>
                  <option value="general_fitness">General fitness</option>
                  <option value="not_sure">Not sure</option>
                </Select>
              </div>
            </div>

            <div>
              <Label>Muscle Groups or Abilities to Prioritize</Label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['chest', 'Chest'],
                    ['back', 'Back'],
                    ['shoulders', 'Shoulders'],
                    ['arms', 'Arms'],
                    ['core', 'Core / Abs'],
                    ['legs', 'Legs'],
                    ['glutes', 'Glutes'],
                    ['balanced', 'Overall Balanced'],
                  ] as [MusclePriorityOption, string][]
                ).map(([key, label]) => {
                  const selected = answers.priorityMuscles.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setAnswers({
                          ...answers,
                          priorityMuscles: toggleArrayItem(answers.priorityMuscles, key),
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="ob-weak">Relative weak areas or notes (optional)</Label>
              <Textarea
                id="ob-weak"
                placeholder="e.g., Chest and shoulders feel weaker in pressing, or just want general consistency..."
                value={answers.weakAreaNote ?? ''}
                onChange={(e) => setAnswers({ ...answers, weakAreaNote: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: EXPERIENCE & HISTORY */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>C. Experience &amp; Training History</CardTitle>
            <CardDescription>
              Determines conservative starting volume and whether a 4-week reintroduction ramp is needed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-exp">Training Experience</Label>
                <Select
                  id="ob-exp"
                  value={answers.experienceLevel}
                  onChange={(e) =>
                    setAnswers({ ...answers, experienceLevel: e.target.value as ExperienceLevelOption })
                  }
                >
                  <option value="beginner">Beginner / never trained consistently</option>
                  <option value="novice">Novice / some experience</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="unsure">Unsure</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-break">Recent break from consistent training (weeks)</Label>
                <Input
                  id="ob-break"
                  type="number"
                  min="0"
                  max="104"
                  value={answers.recentBreakWeeks ?? 0}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      recentBreakWeeks: parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  3+ weeks triggers a 4-week gradual ramp-up phase.
                </p>
              </div>
            </div>
            <div>
              <Label htmlFor="ob-prev">Previous split or routine (optional)</Label>
              <Input
                id="ob-prev"
                placeholder="e.g., Full body, Upper/Lower, PPL, home workouts, or none"
                value={answers.previousSplit ?? ''}
                onChange={(e) => setAnswers({ ...answers, previousSplit: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: LOCATION, EQUIPMENT & SCHEDULE */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>D. Equipment &amp; Realistic Schedule</CardTitle>
            <CardDescription>
              We only prescribe exercises matching the equipment you actually have access to.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="ob-loc">Training Location</Label>
              <Select
                id="ob-loc"
                value={answers.trainingLocation}
                onChange={(e) => handleLocationChange(e.target.value as TrainingLocationOption)}
              >
                <option value="commercial_gym">Commercial gym</option>
                <option value="home_gym">Home gym (dumbbells / bench / bands)</option>
                <option value="home_bodyweight">Home without equipment</option>
                <option value="outdoor_calisthenics">Outdoor / park / calisthenics</option>
                <option value="mixed">Mixed</option>
              </Select>
            </div>

            <div>
              <Label>Available Equipment</Label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['bodyweight', 'Bodyweight'],
                    ['machines', 'Gym Machines'],
                    ['cables', 'Cables'],
                    ['dumbbells', 'Dumbbells'],
                    ['barbell_rack', 'Barbell & Rack'],
                    ['pullup_bar', 'Pull-up Bar'],
                    ['bench', 'Bench'],
                    ['resistance_bands', 'Resistance Bands'],
                  ] as [EquipmentKey, string][]
                ).map(([key, label]) => {
                  const selected = answers.availableEquipment.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setAnswers({
                          ...answers,
                          availableEquipment: toggleArrayItem(answers.availableEquipment, key),
                        })
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="ob-days">Realistic gym days / week</Label>
                <Select
                  id="ob-days"
                  value={String(answers.realisticDaysPerWeek)}
                  onChange={(e) =>
                    setAnswers({ ...answers, realisticDaysPerWeek: parseInt(e.target.value, 10) })
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} {d === 1 ? 'day' : 'days'}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-dur">Time per session</Label>
                <Select
                  id="ob-dur"
                  value={String(answers.sessionDurationMinutes)}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      sessionDurationMinutes: parseInt(e.target.value, 10),
                    })
                  }
                >
                  <option value="25">20–30 minutes</option>
                  <option value="40">30–45 minutes</option>
                  <option value="55">45–60 minutes</option>
                  <option value="65">60–75 minutes</option>
                  <option value="80">75–90 minutes</option>
                  <option value="95">90+ minutes</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-time">Preferred Workout Time</Label>
                <Input
                  id="ob-time"
                  type="time"
                  value={answers.preferredWorkoutTime}
                  onChange={(e) => setAnswers({ ...answers, preferredWorkoutTime: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold">Include optional light activity / recovery day?</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Adds a non-compulsory walking/mobility day without raising gym fatigue.
                </div>
              </div>
              <Switch
                checked={answers.optionalExtraActivityDay}
                onCheckedChange={(v) => setAnswers({ ...answers, optionalExtraActivityDay: v })}
                label="Optional light activity day"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: HEALTH, ACTIVITY & SLEEP */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>E. Health, Safety &amp; Recovery</CardTitle>
            <CardDescription>
              Reported injuries automatically filter out aggravating exercises. Never disclose more than you are comfortable sharing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Current injuries, joint pain, or medical considerations</Label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['none', 'None that I know of'],
                    ['shoulder_pain', 'Shoulder pain'],
                    ['knee_pain', 'Knee pain'],
                    ['lower_back_pain', 'Lower back pain'],
                    ['wrist_elbow_pain', 'Wrist / elbow pain'],
                    ['neck_pain', 'Neck pain'],
                    ['medical_condition', 'Medical condition'],
                    ['pregnancy_postpartum', 'Pregnancy / postpartum'],
                    ['red_flag_symptoms', 'Chest pain / dizziness / severe pain'],
                  ] as [InjuryTag, string][]
                ).map(([key, label]) => {
                  const selected = answers.injuries.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === 'none') {
                          setAnswers({ ...answers, injuries: ['none'] });
                        } else {
                          const cleaned = answers.injuries.filter((i) => i !== 'none');
                          const next = toggleArrayItem(cleaned, key);
                          setAnswers({
                            ...answers,
                            injuries: next.length > 0 ? next : ['none'],
                          });
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                        selected
                          ? key === 'red_flag_symptoms'
                            ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                            : 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="ob-act">Daily Activity Outside Gym</Label>
                <Select
                  id="ob-act"
                  value={answers.activityLevel}
                  onChange={(e) =>
                    setAnswers({ ...answers, activityLevel: e.target.value as ActivityLevelOption })
                  }
                >
                  <option value="mostly_sedentary">Mostly sedentary</option>
                  <option value="lightly_active">Lightly active (regular walking)</option>
                  <option value="moderately_active">Moderately active</option>
                  <option value="highly_active">Highly active / physical job</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-sleep">Average Sleep Duration</Label>
                <Select
                  id="ob-sleep"
                  value={answers.sleepBracket}
                  onChange={(e) =>
                    setAnswers({ ...answers, sleepBracket: e.target.value as SleepDurationBracket })
                  }
                >
                  <option value="under_5">Less than 5 hours</option>
                  <option value="5_to_6">5–6 hours</option>
                  <option value="6_to_7">6–7 hours</option>
                  <option value="7_to_8">7–8 hours</option>
                  <option value="8_plus">8+ hours</option>
                  <option value="not_sure">Not sure</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-walk">Daily walking baseline (min)</Label>
                <Input
                  id="ob-walk"
                  type="number"
                  min="0"
                  max="180"
                  value={answers.dailyWalkingHabitMinutes ?? 20}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      dailyWalkingHabitMinutes: parseInt(e.target.value, 10) || 20,
                    })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold">High current work / study stress?</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Caps high-frequency training demands so recovery stays sustainable.
                </div>
              </div>
              <Switch
                checked={Boolean(answers.highWorkStress)}
                onCheckedChange={(v) => setAnswers({ ...answers, highWorkStress: v })}
                label="High work stress"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 5: NUTRITION & PRIVACY */}
      {step === 5 && (
        <Card>
          <CardHeader>
            <CardTitle>F. Nutrition Preferences &amp; Privacy</CardTitle>
            <CardDescription>
              We adapt meal templates to your actual dietary pattern and budget — never forcing foods you avoid.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-diet">Dietary Pattern</Label>
                <Select
                  id="ob-diet"
                  value={answers.dietaryPattern}
                  onChange={(e) => {
                    const diet = e.target.value as DietaryPatternOption;
                    setAnswers({
                      ...answers,
                      dietaryPattern: diet,
                      eggsAvailable: diet === 'vegetarian' || diet === 'vegan' ? false : answers.eggsAvailable,
                      chickenOrMeatFrequency:
                        diet === 'vegetarian' || diet === 'vegan' || diet === 'eggetarian'
                          ? 'never'
                          : answers.chickenOrMeatFrequency,
                    });
                  }}
                >
                  <option value="vegetarian">Vegetarian (no meat/fish/eggs)</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="non_vegetarian">Non-vegetarian</option>
                  <option value="vegan">Vegan</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-budget">Food Budget</Label>
                <Select
                  id="ob-budget"
                  value={answers.foodBudget}
                  onChange={(e) =>
                    setAnswers({ ...answers, foodBudget: e.target.value as FoodBudgetOption })
                  }
                >
                  <option value="tight">Limited / tight budget</option>
                  <option value="moderate">Moderate</option>
                  <option value="flexible">Flexible</option>
                  <option value="not_sure">Not sure</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ob-supp">Supplement Preference</Label>
                <Select
                  id="ob-supp"
                  value={answers.supplementPreference}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      supplementPreference: e.target.value as OnboardingAnswers['supplementPreference'],
                    })
                  }
                >
                  <option value="food_only">Food-based nutrition only (no supplements)</option>
                  <option value="open_to_supplements">Open to supplements if needed</option>
                  <option value="currently_using">Currently using supplements</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ob-avoid">Allergies or Foods Disliked (optional)</Label>
                <Input
                  id="ob-avoid"
                  placeholder="e.g., lactose, peanuts..."
                  value={answers.allergiesOrAvoided ?? ''}
                  onChange={(e) => setAnswers({ ...answers, allergiesOrAvoided: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                  Allow private progress photo storage on this account?
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Photos stay isolated to your account and are never modified or shared.
                </div>
              </div>
              <Switch
                checked={Boolean(answers.photoStorageConsent)}
                onCheckedChange={(v) => setAnswers({ ...answers, photoStorageConsent: v })}
                label="Progress photo privacy consent"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 6: REVIEW GENERATED PLAN & REASONING */}
      {step === 6 && (
        <div className="space-y-4">
          {(validation.missingCritical.length > 0 || validation.warnings.length > 0) && (
            <Card className="border-amber-500/35">
              <CardContent className="p-4 text-xs space-y-1">
                <div className="font-semibold text-amber-400">Input Completeness Notes</div>
                {[...validation.missingCritical, ...validation.warnings].map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </CardContent>
            </Card>
          )}

          {previewPlan.safetyNotices.length > 0 && (
            <Card className="border-rose-500/40 bg-rose-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Safety &amp; Clinical Guidance Notices
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-1.5">
                {previewPlan.safetyNotices.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
                {previewPlan.clarifyingQuestions.length > 0 && (
                  <div className="pt-2 border-t border-rose-500/20">
                    <div className="font-semibold mb-1">Helpful Follow-up Questions:</div>
                    {previewPlan.clarifyingQuestions.map((q, i) => (
                      <div key={i}>— {q}</div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card className="border-[var(--accent)]/35">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <Badge variant="accent">Generated Plan v{previewPlan.versionNumber}</Badge>
                  <CardTitle className="text-xl mt-1.5">{previewPlan.planName}</CardTitle>
                  <CardDescription>{previewPlan.goalStrategy}</CardDescription>
                </div>
                <Badge variant="emerald">{previewPlan.trainingSplitName}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-muted)]">Schedule</div>
                  <div className="text-sm font-bold mt-0.5">
                    {previewPlan.trainingDaysCount} gym days / week
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {previewPlan.optionalActivityDay ? '+ optional light activity day' : 'Rest days included'}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-muted)]">Calories (Provisional Estimate)</div>
                  <div className="text-sm font-bold mt-0.5">
                    {previewPlan.nutrition.calorieTargetMin}–{previewPlan.nutrition.calorieTargetMax} kcal
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {previewPlan.nutrition.formulaUsed}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-muted)]">Protein &amp; Hydration</div>
                  <div className="text-sm font-bold mt-0.5 text-emerald-400">
                    {previewPlan.nutrition.proteinTargetMin}–{previewPlan.nutrition.proteinTargetMax}g P
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Water {previewPlan.nutrition.waterTargetLitersMin}–{previewPlan.nutrition.waterTargetLitersMax}L
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5">
                <div className="font-semibold flex items-center gap-1.5 text-sm">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  Why This Plan Was Selected
                </div>
                <p><strong>Goal:</strong> {previewPlan.reasoning.goalInterpretation}</p>
                <p><strong>Frequency:</strong> {previewPlan.reasoning.trainingFrequency}</p>
                <p><strong>Split:</strong> {previewPlan.reasoning.splitSelection}</p>
                <p><strong>Exercises:</strong> {previewPlan.reasoning.exerciseSelection}</p>
                <p><strong>Ramp-up:</strong> {previewPlan.reasoning.rampUpAdjustment}</p>
                <p><strong>Nutrition:</strong> {previewPlan.reasoning.nutritionStrategy}</p>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold">Weekly Split Preview</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {previewPlan.weeklySchedule.map((d) => (
                    <div
                      key={d.dayOfWeek}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-2.5"
                    >
                      <div className="flex justify-between font-semibold capitalize">
                        <span>{d.dayOfWeek}: {d.title}</span>
                        <span className="text-[var(--text-muted)]">
                          {d.exercises.length > 0 ? `${d.exercises.length} exercises` : d.type.replace('_', ' ')}
                        </span>
                      </div>
                      {d.exercises.length > 0 && (
                        <div className="text-[11px] text-[var(--text-muted)] mt-1">
                          {d.exercises.map((e) => e.name).join(' · ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Explicit Confirmation Guard when replacing an existing active plan */}
              {changeProposal && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2">
                  <div className="font-semibold text-amber-300">
                    Confirm Plan Update (Archives v{activePlan?.versionNumber} &amp; Activates v{changeProposal.proposedPlan.versionNumber})
                  </div>
                  {changeProposal.summaryChanges.map((c, idx) => (
                    <div key={idx} className="text-[var(--text-secondary)]">• {c}</div>
                  ))}
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverwriteChecked}
                      onChange={(e) => setConfirmOverwriteChecked(e.target.checked)}
                    />
                    <span>I confirm replacing my active plan with v{changeProposal.proposedPlan.versionNumber} (history preserved).</span>
                  </label>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-2">
        <Button
          variant="outline"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {step < STEPS.length - 1 ? (
          <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            Next: {STEPS[step + 1]}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            onClick={handleConfirmAndActivate}
            disabled={Boolean(changeProposal && !confirmOverwriteChecked)}
          >
            <CheckCircle2 className="h-4 w-4" />
            {changeProposal ? 'Confirm & Activate Updated Plan' : 'Activate Personalized Plan'}
          </Button>
        )}
      </div>
    </div>
  );
}
