export type ExercisePattern = 'push' | 'pull' | 'legs' | 'core' | 'skill' | 'mobility';
export type TrackingType = 'reps' | 'hold';

export type SeedExercise = {
  id: string;
  name: string;
  pattern: ExercisePattern;
  trackingType: TrackingType;
  supportsLoad: boolean;
};

const reps = (pattern: ExercisePattern, slug: string, name: string, supportsLoad = false) => ({
  id: `ex.${slug}`,
  name,
  pattern,
  trackingType: 'reps' as const,
  supportsLoad,
});

const hold = (pattern: ExercisePattern, slug: string, name: string, supportsLoad = false) => ({
  id: `ex.${slug}`,
  name,
  pattern,
  trackingType: 'hold' as const,
  supportsLoad,
});

/** IDs are permanent: logged workouts refer to them. Add new ones rather than renaming slugs. */
export const SEED_EXERCISES: readonly SeedExercise[] = [
  reps('push', 'wall-push-up', 'Wall push-up'),
  reps('push', 'incline-push-up', 'Incline push-up'),
  reps('push', 'knee-push-up', 'Knee push-up'),
  reps('push', 'push-up', 'Push-up', true),
  reps('push', 'diamond-push-up', 'Diamond push-up', true),
  reps('push', 'archer-push-up', 'Archer push-up'),
  reps('push', 'pseudo-planche-push-up', 'Pseudo-planche push-up'),
  reps('push', 'decline-push-up', 'Decline push-up', true),
  reps('push', 'pike-push-up', 'Pike push-up'),
  reps('push', 'elevated-pike-push-up', 'Elevated pike push-up'),
  reps('push', 'wall-handstand-push-up', 'Handstand push-up (wall)'),
  reps('push', 'bench-dip', 'Bench dip'),
  reps('push', 'parallel-bar-dip', 'Parallel-bar dip', true),
  reps('push', 'ring-dip', 'Ring dip', true),

  hold('pull', 'dead-hang', 'Dead hang', true),
  hold('pull', 'active-hang', 'Active hang'),
  reps('pull', 'scapular-pull', 'Scapular pull'),
  reps('pull', 'incline-row', 'Incline row', true),
  reps('pull', 'tuck-row', 'Tuck row'),
  reps('pull', 'negative-pull-up', 'Negative pull-up', true),
  reps('pull', 'band-assisted-pull-up', 'Band-assisted pull-up'),
  reps('pull', 'chin-up', 'Chin-up', true),
  reps('pull', 'pull-up', 'Pull-up', true),
  reps('pull', 'archer-pull-up', 'Archer pull-up'),
  reps('pull', 'muscle-up', 'Muscle-up', true),

  reps('legs', 'squat', 'Squat', true),
  reps('legs', 'split-squat', 'Split squat', true),
  reps('legs', 'lunge', 'Lunge', true),
  reps('legs', 'step-up', 'Step-up', true),
  reps('legs', 'bulgarian-split-squat', 'Bulgarian split squat', true),
  reps('legs', 'assisted-pistol', 'Assisted pistol squat'),
  reps('legs', 'pistol', 'Pistol squat', true),
  reps('legs', 'calf-raise', 'Calf raise', true),
  reps('legs', 'glute-bridge', 'Glute bridge', true),
  reps('legs', 'nordic-curl-negative', 'Nordic curl negative'),

  hold('core', 'plank', 'Plank', true),
  hold('core', 'side-plank', 'Side plank'),
  hold('core', 'hollow-hold', 'Hollow hold'),
  hold('core', 'arch-hold', 'Arch hold'),
  reps('core', 'dead-bug', 'Dead bug'),
  reps('core', 'knee-raise', 'Knee raise', true),
  reps('core', 'hanging-leg-raise', 'Hanging leg raise', true),
  reps('core', 'toes-to-bar', 'Toes-to-bar'),

  hold('skill', 'wall-handstand', 'Wall handstand'),
  hold('skill', 'freestanding-handstand', 'Freestanding handstand'),
  hold('skill', 'tuck-l-sit', 'Tuck L-sit'),
  hold('skill', 'l-sit', 'L-sit', true),
  hold('skill', 'frog-stand', 'Frog stand'),
  hold('skill', 'tuck-planche', 'Tuck planche'),
  hold('skill', 'tuck-front-lever', 'Tuck front lever'),
  hold('skill', 'tuck-back-lever', 'Tuck back lever'),
];

export const EXERCISE_CONTENT_VERSION = 1;
