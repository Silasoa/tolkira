import type {
  JsonObject,
  PlaywrightAnnotation,
  PlaywrightAttachment,
  PlaywrightError,
  PlaywrightOutput,
  PlaywrightResult,
  PlaywrightSpec,
  PlaywrightStep,
  PlaywrightSuite,
  PlaywrightTest,
} from './types.js';

export function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function invalid(source: string, detail: string): Error {
  return new Error(`Invalid Playwright JSON in ${source}: ${detail}`);
}

export function optionalString(
  value: JsonObject,
  field: string,
  source: string,
  where: string,
): string | undefined {
  const fieldValue = value[field];
  if (fieldValue === undefined) return undefined;
  if (typeof fieldValue !== 'string') {
    throw invalid(source, `${where}.${field} must be a string.`);
  }
  return fieldValue;
}

export function optionalNumber(
  value: JsonObject,
  field: string,
  source: string,
  where: string,
): number | undefined {
  const fieldValue = value[field];
  if (fieldValue === undefined) return undefined;
  if (typeof fieldValue !== 'number' || !Number.isFinite(fieldValue)) {
    throw invalid(source, `${where}.${field} must be a number.`);
  }
  return fieldValue;
}

function arrayOf(
  value: JsonObject,
  field: string,
  source: string,
  where: string,
): unknown[] {
  const fieldValue = value[field];
  if (!Array.isArray(fieldValue)) {
    throw invalid(source, `${where}.${field} must be an array.`);
  }
  return fieldValue;
}

export function validateError(
  value: unknown,
  source: string,
  where: string,
): PlaywrightError {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  const error: PlaywrightError = {};
  for (const field of ['message', 'value', 'stack', 'snippet'] as const) {
    const text = optionalString(value, field, source, where);
    if (text !== undefined) error[field] = text;
  }
  if (value.location !== undefined) {
    if (!isObject(value.location)) {
      throw invalid(source, `${where}.location must be an object.`);
    }
    const file = optionalString(
      value.location,
      'file',
      source,
      `${where}.location`,
    );
    const line = optionalNumber(
      value.location,
      'line',
      source,
      `${where}.location`,
    );
    const column = optionalNumber(
      value.location,
      'column',
      source,
      `${where}.location`,
    );
    error.location = {
      ...(file === undefined ? {} : { file }),
      ...(line === undefined ? {} : { line }),
      ...(column === undefined ? {} : { column }),
    };
  }
  return error;
}

function validateStep(
  value: unknown,
  source: string,
  where: string,
): PlaywrightStep {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  if (typeof value.title !== 'string') {
    throw invalid(source, `${where}.title must be a string.`);
  }
  if (typeof value.duration !== 'number' || !Number.isFinite(value.duration)) {
    throw invalid(source, `${where}.duration must be a number.`);
  }
  const step: PlaywrightStep = {
    title: value.title,
    duration: value.duration,
    steps: [],
  };
  const subtitle = optionalString(value, 'subtitle', source, where);
  if (subtitle !== undefined) step.subtitle = subtitle;
  if (value.error !== undefined) {
    step.error = validateError(value.error, source, `${where}.error`);
  }
  if (value.steps !== undefined) {
    step.steps = arrayOf(value, 'steps', source, where).map((child, index) =>
      validateStep(child, source, `${where}.steps[${index}]`),
    );
  }
  return step;
}

function validateAttachment(
  value: unknown,
  source: string,
  where: string,
): PlaywrightAttachment {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  if (typeof value.contentType !== 'string') {
    throw invalid(source, `${where}.contentType must be a string.`);
  }
  const attachment: PlaywrightAttachment = {
    name: 'attachment',
    contentType: value.contentType,
  };
  const name = optionalString(value, 'name', source, where);
  if (name !== undefined) attachment.name = name;
  const body = optionalString(value, 'body', source, where);
  if (body !== undefined) attachment.body = body;
  const file = optionalString(value, 'path', source, where);
  if (file !== undefined) attachment.path = file;
  return attachment;
}

function validateOutput(
  value: unknown,
  source: string,
  where: string,
): PlaywrightOutput {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  const output: PlaywrightOutput = {};
  const text = optionalString(value, 'text', source, where);
  if (text !== undefined) output.text = text;
  const buffer = optionalString(value, 'buffer', source, where);
  if (buffer !== undefined) output.buffer = buffer;
  if (output.text === undefined && output.buffer === undefined) {
    throw invalid(source, `${where} must have a text or buffer string.`);
  }
  return output;
}

function validateResult(
  value: unknown,
  source: string,
  where: string,
): PlaywrightResult {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  if (typeof value.status !== 'string') {
    throw invalid(source, `${where}.status must be a string.`);
  }
  if (typeof value.duration !== 'number' || !Number.isFinite(value.duration)) {
    throw invalid(source, `${where}.duration must be a number.`);
  }
  const result: PlaywrightResult = {
    status: value.status,
    duration: value.duration,
    retry: optionalNumber(value, 'retry', source, where) ?? 0,
    errors: [],
    steps: [],
    attachments: [],
    stdout: [],
    stderr: [],
  };
  const startTime = optionalString(value, 'startTime', source, where);
  if (startTime !== undefined) result.startTime = startTime;
  if (value.error !== undefined) {
    result.error = validateError(value.error, source, `${where}.error`);
  }
  if (value.errors !== undefined) {
    result.errors = arrayOf(value, 'errors', source, where).map(
      (entry, index) =>
        validateError(entry, source, `${where}.errors[${index}]`),
    );
  }
  if (value.steps !== undefined) {
    result.steps = arrayOf(value, 'steps', source, where).map((entry, index) =>
      validateStep(entry, source, `${where}.steps[${index}]`),
    );
  }
  if (value.attachments !== undefined) {
    result.attachments = arrayOf(value, 'attachments', source, where).map(
      (entry, index) =>
        validateAttachment(entry, source, `${where}.attachments[${index}]`),
    );
  }
  for (const field of ['stdout', 'stderr'] as const) {
    if (value[field] !== undefined) {
      result[field] = arrayOf(value, field, source, where).map((entry, index) =>
        validateOutput(entry, source, `${where}.${field}[${index}]`),
      );
    }
  }
  return result;
}

function validateAnnotation(
  value: unknown,
  source: string,
  where: string,
): PlaywrightAnnotation {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  if (typeof value.type !== 'string') {
    throw invalid(source, `${where}.type must be a string.`);
  }
  const description = optionalString(value, 'description', source, where);
  return { type: value.type, ...(description ? { description } : {}) };
}

function validateTest(
  value: unknown,
  source: string,
  where: string,
): PlaywrightTest {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  const test: PlaywrightTest = {
    annotations: [],
    results: arrayOf(value, 'results', source, where).map((entry, index) =>
      validateResult(entry, source, `${where}.results[${index}]`),
    ),
  };
  const projectName = optionalString(value, 'projectName', source, where);
  if (projectName !== undefined) test.projectName = projectName;
  const projectId = optionalString(value, 'projectId', source, where);
  if (projectId !== undefined) test.projectId = projectId;
  const status = optionalString(value, 'status', source, where);
  if (status !== undefined) test.status = status;
  const expectedStatus = optionalString(value, 'expectedStatus', source, where);
  if (expectedStatus !== undefined) test.expectedStatus = expectedStatus;
  if (value.annotations !== undefined) {
    test.annotations = arrayOf(value, 'annotations', source, where).map(
      (entry, index) =>
        validateAnnotation(entry, source, `${where}.annotations[${index}]`),
    );
  }
  return test;
}

function validateSpec(
  value: unknown,
  source: string,
  where: string,
): PlaywrightSpec {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  if (typeof value.title !== 'string') {
    throw invalid(source, `${where}.title must be a string.`);
  }
  const spec: PlaywrightSpec = {
    title: value.title,
    tags: [],
    tests: arrayOf(value, 'tests', source, where).map((entry, index) =>
      validateTest(entry, source, `${where}.tests[${index}]`),
    ),
  };
  const file = optionalString(value, 'file', source, where);
  if (file !== undefined) spec.file = file;
  const line = optionalNumber(value, 'line', source, where);
  if (line !== undefined) spec.line = line;
  const column = optionalNumber(value, 'column', source, where);
  if (column !== undefined) spec.column = column;
  if (value.tags !== undefined) {
    spec.tags = arrayOf(value, 'tags', source, where).map((tag, index) => {
      if (typeof tag !== 'string') {
        throw invalid(source, `${where}.tags[${index}] must be a string.`);
      }
      return tag;
    });
  }
  return spec;
}

export function validateSuite(
  value: unknown,
  source: string,
  where: string,
): PlaywrightSuite {
  if (!isObject(value)) {
    throw invalid(source, `${where} must be an object.`);
  }
  const suite: PlaywrightSuite = {
    specs: arrayOf(value, 'specs', source, where).map((entry, index) =>
      validateSpec(entry, source, `${where}.specs[${index}]`),
    ),
    suites: [],
  };
  const title = optionalString(value, 'title', source, where);
  if (title !== undefined) suite.title = title;
  const file = optionalString(value, 'file', source, where);
  if (file !== undefined) suite.file = file;
  const line = optionalNumber(value, 'line', source, where);
  if (line !== undefined) suite.line = line;
  const column = optionalNumber(value, 'column', source, where);
  if (column !== undefined) suite.column = column;
  if (value.suites !== undefined) {
    suite.suites = arrayOf(value, 'suites', source, where).map((entry, index) =>
      validateSuite(entry, source, `${where}.suites[${index}]`),
    );
  }
  return suite;
}
