import test from "node:test";
import assert from "node:assert/strict";
import {
  FINISH_SPECS,
  LIGHTING_SPECS,
  SHAPE_SPECS,
  clampExplodeAmount,
  clampMotionSpeed,
  computeExplodedPosition,
  computeSculptureMotion,
  dampValue,
  getCameraPresetForShape,
  getShapeSpec,
  stepCircularIndex,
} from "./preview3dConfig";

test("all 5 sculptural 3D shapes are composite multi-part models (3-12 parts)", () => {
  assert.equal(SHAPE_SPECS.length, 5);
  for (const spec of SHAPE_SPECS) {
    assert.ok(spec.partCount >= 3 && spec.partCount <= 12, `${spec.id} partCount out of range`);
    assert.equal(getShapeSpec(spec.id).id, spec.id);
  }
});

test("every PBR finish provides >= 0.25 roughness contrast between primary and adjacent secondary/plinth parts", () => {
  for (const finish of Object.values(FINISH_SPECS)) {
    const primaryToSecondary = Math.abs(finish.primary.roughness - finish.secondary.roughness);
    const primaryToPlinth = Math.abs(finish.primary.roughness - finish.plinth.roughness);
    assert.ok(
      primaryToSecondary >= 0.25,
      `${finish.id} primary/secondary roughness delta too small (${primaryToSecondary})`
    );
    assert.ok(
      primaryToPlinth >= 0.25,
      `${finish.id} primary/plinth roughness delta too small (${primaryToPlinth})`
    );
  }
});

test("lighting presets configure warm/cool lighting rigs and horizon fog", () => {
  for (const rig of Object.values(LIGHTING_SPECS)) {
    assert.ok(rig.exposure >= 1.0 && rig.exposure <= 1.3);
    assert.ok(rig.fogDensity > 0);
    assert.ok(rig.keyIntensity > 0 && rig.hemiIntensity > 0 && rig.rimIntensity > 0);
  }
});

test("camera presets adapt target height to each shape and clamp values safely", () => {
  const hero = getCameraPresetForShape("obsidian-loop", "hero");
  const closeup = getCameraPresetForShape("obsidian-loop", "closeup");
  const top = getCameraPresetForShape("gallery-ribbon", "top");
  assert.ok(closeup.position[2] < hero.position[2], "closeup should be nearer than hero");
  assert.ok(top.position[1] > hero.position[1], "top preset should sit higher than hero");
  assert.equal(clampExplodeAmount(-0.4), 0);
  assert.equal(clampExplodeAmount(1.8), 1);
  assert.equal(clampMotionSpeed(-2), 0);
  assert.equal(clampMotionSpeed(9), 2.5);
});

test("exploded view and exponential damping math converge deterministically", () => {
  const collapsed = computeExplodedPosition([0, 1.4, 0], [0.5, 0.8, -0.4], 0);
  const exploded = computeExplodedPosition([0, 1.4, 0], [0.5, 0.8, -0.4], 1);
  assert.deepEqual(collapsed, [0, 1.4, 0]);
  assert.deepEqual(exploded, [0.5, 2.2, -0.4]);

  const step1 = dampValue(0, 10, 6, 0.05);
  assert.ok(step1 > 0 && step1 < 10);
  const settled = dampValue(9.99, 10, 8, 0.1);
  assert.ok(settled > 9.99 && settled <= 10);
});

test("circular media stepping wraps cleanly in both directions", () => {
  assert.equal(stepCircularIndex(0, -1, 7), 6);
  assert.equal(stepCircularIndex(6, 1, 7), 0);
  assert.equal(stepCircularIndex(2, 1, 7), 3);
  assert.equal(stepCircularIndex(0, 1, 0), -1);
});

test("sculpture motion respects organicMorph toggle, speed scaling, and keeps visuals front-biased", () => {
  const flat = computeSculptureMotion(2.0, 1.0, false);
  const morph = computeSculptureMotion(1.0, 1.0, true);
  assert.equal(flat.breathScale, 1);
  assert.notEqual(morph.breathScale, 1);
  assert.ok(Math.abs(flat.yaw) <= 0.45, "showcase sway should keep visuals front-facing");
  const later = computeSculptureMotion(25.0, 1.0, true);
  assert.ok(Math.abs(later.yaw) <= 0.45, "yaw must stay bounded over long sessions");
  const frozen = computeSculptureMotion(5.0, 0, true);
  assert.equal(frozen.yaw, 0);
  assert.equal(frozen.floatY, 0);
});
