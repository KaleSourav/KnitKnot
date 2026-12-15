// server/app.ts
import express from "express";

// node_modules/uncrypto/dist/crypto.node.mjs
import nodeCrypto from "node:crypto";
var subtle = nodeCrypto.webcrypto?.subtle || {};

// node_modules/@upstash/redis/chunk-HJPPKKDO.mjs
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var error_exports = {};
__export(error_exports, {
  UpstashError: () => UpstashError,
  UpstashJSONParseError: () => UpstashJSONParseError,
  UrlError: () => UrlError
});
var UpstashError = class extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "UpstashError";
  }
};
var UrlError = class extends Error {
  constructor(url) {
    super(
      `Upstash Redis client was passed an invalid URL. You should pass a URL starting with https. Received: "${url}". `
    );
    this.name = "UrlError";
  }
};
var UpstashJSONParseError = class extends UpstashError {
  constructor(body, options) {
    const truncatedBody = body.length > 200 ? body.slice(0, 200) + "..." : body;
    super(`Unable to parse response body: ${truncatedBody}`, options);
    this.name = "UpstashJSONParseError";
  }
};
function parseJSON(value) {
  return JSON.parse(stripBOM(value));
}
function stripBOM(value) {
  return typeof value === "string" && value.startsWith("\uFEFF") ? value.slice(1) : value;
}
function parseRecursive(obj) {
  const parsed = Array.isArray(obj) ? obj.map((o) => {
    try {
      return parseRecursive(o);
    } catch {
      return o;
    }
  }) : parseJSON(obj);
  if (typeof parsed === "number" && parsed.toString() !== stripBOM(obj)) {
    return obj;
  }
  return parsed;
}
function parseResponse(result) {
  try {
    return parseRecursive(result);
  } catch {
    return result;
  }
}
function deserializeScanResponse(result) {
  return [result[0], ...parseResponse(result.slice(1))];
}
function deserializeScanWithTypesResponse(result) {
  const [cursor, keys] = result;
  const parsedKeys = [];
  for (let i = 0; i < keys.length; i += 2) {
    parsedKeys.push({ key: keys[i], type: keys[i + 1] });
  }
  return [cursor, parsedKeys];
}
function mergeHeaders(...headers) {
  const merged = {};
  for (const header of headers) {
    if (!header) continue;
    for (const [key, value] of Object.entries(header)) {
      if (value !== void 0 && value !== null) {
        merged[key] = value;
      }
    }
  }
  return merged;
}
function setOwnProperty(obj, key, value) {
  if (key === "__proto__") {
    Object.defineProperty(obj, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true
    });
  } else {
    obj[key] = value;
  }
}
function kvArrayToObject(v) {
  if (typeof v === "object" && v !== null && !Array.isArray(v)) return v;
  if (!Array.isArray(v)) return {};
  const obj = {};
  for (let i = 0; i < v.length; i += 2) {
    if (typeof v[i] === "string") setOwnProperty(obj, v[i], v[i + 1]);
  }
  return obj;
}
var MAX_BUFFER_SIZE = 1024 * 1024;
var HttpClient = class {
  baseUrl;
  headers;
  options;
  readYourWrites;
  upstashSyncToken = "";
  hasCredentials;
  retry;
  constructor(config) {
    this.options = {
      backend: config.options?.backend,
      agent: config.agent,
      responseEncoding: config.responseEncoding ?? false,
      cache: config.cache,
      signal: config.signal,
      keepAlive: config.keepAlive ?? true
    };
    this.upstashSyncToken = "";
    this.readYourWrites = config.readYourWrites ?? true;
    this.baseUrl = (config.baseUrl || "").replace(/\/$/, "");
    const urlRegex = /^https?:\/\/[^\s#$./?].\S*$/;
    if (this.baseUrl && !urlRegex.test(this.baseUrl)) {
      throw new UrlError(this.baseUrl);
    }
    this.headers = {
      "Content-Type": "application/json",
      ...config.headers
    };
    this.hasCredentials = Boolean(this.baseUrl && this.headers.authorization.split(" ")[1]);
    if (this.options.responseEncoding === "base64") {
      this.headers["Upstash-Encoding"] = "base64";
    }
    this.retry = typeof config.retry === "boolean" && !config.retry ? {
      attempts: 0,
      backoff: () => 0
    } : {
      attempts: config.retry?.retries ?? 5,
      backoff: config.retry?.backoff ?? ((retryCount) => Math.exp(retryCount) * 50)
    };
  }
  mergeTelemetry(telemetry) {
    this.headers = merge(this.headers, "Upstash-Telemetry-Runtime", telemetry.runtime);
    this.headers = merge(this.headers, "Upstash-Telemetry-Platform", telemetry.platform);
    this.headers = merge(this.headers, "Upstash-Telemetry-Sdk", telemetry.sdk);
  }
  async request(req) {
    if (this.readYourWrites) {
      this.headers["upstash-sync-token"] = this.upstashSyncToken;
    }
    const requestHeaders = mergeHeaders(this.headers, req.headers ?? {});
    const requestUrl = [this.baseUrl, ...(req.path ?? []).map((s) => encodePathSegment(s))].join(
      "/"
    );
    const isEventStream = requestHeaders.Accept === "text/event-stream";
    const signal = req.signal ?? this.options.signal;
    const isSignalFunction = typeof signal === "function";
    const requestOptions = {
      cache: this.options.cache,
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(req.body),
      keepalive: this.options.keepAlive,
      agent: this.options.agent,
      signal: isSignalFunction ? signal() : signal,
      /**
       * Fastly specific
       */
      backend: this.options.backend
    };
    if (!this.hasCredentials) {
      console.warn(
        "[Upstash Redis] Redis client was initialized without url or token. Failed to execute command."
      );
    }
    let res = null;
    let error = null;
    for (let i = 0; i <= this.retry.attempts; i++) {
      if (i > 0 && requestHeaders["Upstash-Telemetry-Sdk"]) {
        requestHeaders["Upstash-Telemetry-Retry"] = String(i);
      }
      try {
        res = await fetch(requestUrl, requestOptions);
        break;
      } catch (error_) {
        if (requestOptions.signal?.aborted && isSignalFunction) {
          throw error_;
        } else if (requestOptions.signal?.aborted) {
          const reason = requestOptions.signal.reason;
          const myBlob = new Blob([
            // Error reasons (e.g. the default DOMException) would serialize to an empty object
            JSON.stringify({ result: reason instanceof Error ? null : reason ?? null })
          ]);
          const myOptions = {
            status: 200,
            statusText: "Aborted"
          };
          res = new Response(myBlob, myOptions);
          break;
        }
        error = error_;
        if (i < this.retry.attempts) {
          await new Promise((r) => setTimeout(r, this.retry.backoff(i)));
        }
      }
    }
    if (!res) {
      throw error ?? new Error("Exhausted all retries");
    }
    if (!res.ok) {
      let body2;
      const rawBody2 = await res.text();
      try {
        body2 = JSON.parse(rawBody2);
      } catch (error2) {
        throw new UpstashJSONParseError(rawBody2, { cause: error2 });
      }
      throw new UpstashError(`${body2.error}, command was: ${JSON.stringify(req.body)}`);
    }
    if (this.readYourWrites) {
      const headers = res.headers;
      this.upstashSyncToken = headers.get("upstash-sync-token") ?? "";
    }
    if (isEventStream && req && req.onMessage && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      (async () => {
        try {
          let buffer = "";
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            if (buffer.length > MAX_BUFFER_SIZE) {
              throw new Error("Buffer size exceeded (1MB)");
            }
            for (const line of lines) {
              if (line.startsWith("data: ")) {
                const data = line.slice(6);
                req.onMessage?.(data);
              }
            }
          }
        } catch (error2) {
          if (error2 instanceof Error && error2.name === "AbortError") {
          } else {
            console.error("Stream reading error:", error2);
          }
        } finally {
          try {
            await reader.cancel();
          } catch {
          }
        }
      })();
      return { result: 1 };
    }
    let body;
    const rawBody = await res.text();
    try {
      body = JSON.parse(rawBody);
    } catch (error2) {
      throw new UpstashJSONParseError(rawBody, { cause: error2 });
    }
    if (this.readYourWrites) {
      const headers = res.headers;
      this.upstashSyncToken = headers.get("upstash-sync-token") ?? "";
    }
    if (this.options.responseEncoding === "base64") {
      if (Array.isArray(body)) {
        return body.map(({ result: result2, error: error2 }) => ({
          result: decode(result2),
          error: error2
        }));
      }
      const result = decode(body.result);
      return { result, error: body.error };
    }
    return body;
  }
};
function base64decode(b64) {
  let dec = "";
  try {
    const binString = atob(b64);
    const size = binString.length;
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      bytes[i] = binString.charCodeAt(i);
    }
    dec = new TextDecoder().decode(bytes);
  } catch {
    dec = b64;
  }
  return dec;
}
function decode(raw) {
  let result = void 0;
  switch (typeof raw) {
    case "undefined": {
      return raw;
    }
    case "number": {
      result = raw;
      break;
    }
    case "object": {
      if (Array.isArray(raw)) {
        result = raw.map(
          (v) => typeof v === "string" ? base64decode(v) : Array.isArray(v) ? v.map((element) => decode(element)) : v
        );
      } else {
        result = null;
      }
      break;
    }
    case "string": {
      result = raw === "OK" ? "OK" : base64decode(raw);
      break;
    }
    default: {
      break;
    }
  }
  return result;
}
function merge(obj, key, value) {
  if (!value) {
    return obj;
  }
  if (!obj[key]) {
    obj[key] = value;
    return obj;
  }
  const values = obj[key].split(",").map((v) => v.trim());
  if (!values.includes(value.trim())) {
    obj[key] = [obj[key], value].join(",");
  }
  return obj;
}
function encodePathSegment(segment) {
  if (segment === "." || segment === "..") {
    throw new UpstashError(`"${segment}" can not be used in the request path.`);
  }
  return encodeURIComponent(segment);
}
var defaultSerializer = (c) => {
  switch (typeof c) {
    case "string":
    case "number":
    case "boolean": {
      return c;
    }
    default: {
      return JSON.stringify(c);
    }
  }
};
var Command = class {
  command;
  serialize;
  deserialize;
  headers;
  path;
  onMessage;
  isStreaming;
  signal;
  /**
   * Create a new command instance.
   *
   * You can define a custom `deserialize` function. By default we try to deserialize as json.
   */
  constructor(command, opts) {
    this.serialize = defaultSerializer;
    this.deserialize = opts?.automaticDeserialization === void 0 || opts.automaticDeserialization ? opts?.deserialize ?? parseResponse : (x) => x;
    this.command = command.map((c) => this.serialize(c));
    this.headers = opts?.headers;
    this.path = opts?.path;
    this.onMessage = opts?.streamOptions?.onMessage;
    this.isStreaming = opts?.streamOptions?.isStreaming ?? false;
    this.signal = opts?.streamOptions?.signal;
    if (opts?.latencyLogging) {
      const originalExec = this.exec.bind(this);
      this.exec = async (client) => {
        const start = performance.now();
        const result = await originalExec(client);
        const end = performance.now();
        const loggerResult = (end - start).toFixed(2);
        console.log(
          `Latency for \x1B[38;2;19;185;39m${this.command[0].toString().toUpperCase()}\x1B[0m: \x1B[38;2;0;255;255m${loggerResult} ms\x1B[0m`
        );
        return result;
      };
    }
  }
  /**
   * Execute the command using a client.
   */
  async exec(client) {
    const { result, error } = await client.request({
      body: this.command,
      path: this.path,
      upstashSyncToken: client.upstashSyncToken,
      headers: this.headers,
      onMessage: this.onMessage,
      isStreaming: this.isStreaming,
      signal: this.signal
    });
    if (error) {
      throw new UpstashError(error);
    }
    if (result === void 0) {
      throw new TypeError("Request did not return a result");
    }
    return this.deserialize(result);
  }
};
var ExecCommand = class extends Command {
  constructor(cmd, opts) {
    const normalizedCmd = cmd.map((arg) => typeof arg === "string" ? arg : String(arg));
    super(normalizedCmd, opts);
  }
};
var FIELD_TYPES = [
  "TEXT",
  "U64",
  "I64",
  "F64",
  "BOOL",
  "DATE",
  "KEYWORD",
  "FACET",
  "HYBRID"
];
function isFieldType(value) {
  return typeof value === "string" && FIELD_TYPES.includes(value);
}
function isDetailedField(value) {
  return typeof value === "object" && value !== null && "type" in value && isFieldType(value.type);
}
function isNestedSchema(value) {
  return typeof value === "object" && value !== null && !isDetailedField(value);
}
function flattenSchema(schema, pathPrefix = []) {
  const fields = [];
  for (const [key, value] of Object.entries(schema)) {
    const currentPath = [...pathPrefix, key];
    const pathString = currentPath.join(".");
    if (isFieldType(value)) {
      fields.push({
        path: pathString,
        type: value
      });
    } else if (isDetailedField(value)) {
      fields.push({
        path: pathString,
        type: value.type,
        fast: "fast" in value ? value.fast : void 0,
        noTokenize: "noTokenize" in value ? value.noTokenize : void 0,
        noStem: "noStem" in value ? value.noStem : void 0,
        from: "from" in value ? value.from : void 0
      });
    } else if (isNestedSchema(value)) {
      const nestedFields = flattenSchema(value, currentPath);
      fields.push(...nestedFields);
    }
  }
  return fields;
}
function hasFieldAbove(pathParts, names) {
  for (let length = 1; length < pathParts.length; length++) {
    if (names.has(pathParts.slice(0, length).join("."))) {
      return true;
    }
  }
  return false;
}
function isDocument(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function deserializeQueryResponse(rawResponse) {
  return rawResponse.map((itemRaw) => {
    const raw = itemRaw;
    const key = raw[0];
    const score = Number(raw[1]);
    const rawFields = raw[2];
    if (rawFields === void 0) {
      return { key, score };
    }
    if (!Array.isArray(rawFields) || rawFields.length === 0) {
      return { key, score, data: {} };
    }
    const fields = rawFields;
    if (fields.length === 1 && fields[0][0] === "$" && isDocument(fields[0][1])) {
      return { key, score, data: fields[0][1] };
    }
    const data = {};
    const names = new Set(fields.map((field) => field[0]));
    for (const fieldRaw of fields) {
      const key2 = fieldRaw[0];
      const value = fieldRaw[1];
      const pathParts = key2.split(".");
      if (hasFieldAbove(pathParts, names)) {
        setOwnProperty(data, key2, value);
        continue;
      }
      let currentObj = data;
      for (const pathPart of pathParts.slice(0, -1)) {
        const existing = Object.prototype.hasOwnProperty.call(currentObj, pathPart) ? currentObj[pathPart] : void 0;
        if (typeof existing === "object" && existing !== null) {
          currentObj = existing;
        } else {
          const nested = {};
          setOwnProperty(currentObj, pathPart, nested);
          currentObj = nested;
        }
      }
      setOwnProperty(currentObj, pathParts.at(-1), value);
    }
    return { key, score, data };
  });
}
function deserializeDescribeResponse(rawResponse) {
  const description = {};
  for (let i = 0; i < rawResponse.length; i += 2) {
    const descriptor = rawResponse[i];
    switch (descriptor) {
      case "name": {
        description["name"] = rawResponse[i + 1];
        break;
      }
      case "type": {
        description["dataType"] = rawResponse[i + 1].toLowerCase();
        break;
      }
      case "prefixes": {
        description["prefixes"] = rawResponse[i + 1];
        break;
      }
      case "language": {
        description["language"] = rawResponse[i + 1];
        break;
      }
      case "schema": {
        const schema = {};
        for (const fieldDescription of rawResponse[i + 1]) {
          const fieldName = fieldDescription[0];
          const fieldInfo = { type: fieldDescription[1] };
          if (fieldDescription.length > 2) {
            for (let j = 2; j < fieldDescription.length; j++) {
              const fieldOption = fieldDescription[j];
              switch (fieldOption) {
                case "NOSTEM": {
                  fieldInfo.noStem = true;
                  break;
                }
                case "NOTOKENIZE": {
                  fieldInfo.noTokenize = true;
                  break;
                }
                case "FAST": {
                  fieldInfo.fast = true;
                  break;
                }
                case "FROM": {
                  fieldInfo.from = fieldDescription[++j];
                  break;
                }
              }
            }
          }
          setOwnProperty(schema, fieldName, fieldInfo);
        }
        description["schema"] = schema;
        break;
      }
    }
  }
  return description;
}
function parseCountResponse(rawResponse) {
  return typeof rawResponse === "number" ? rawResponse : Number.parseInt(rawResponse, 10);
}
function deserializeAggregateResponse(rawResponse) {
  return parseAggregationArray(rawResponse);
}
function parseAggregationArray(arr) {
  const result = {};
  for (let i = 0; i < arr.length; i += 2) {
    const key = arr[i];
    const value = arr[i + 1];
    if (Array.isArray(value)) {
      if (value.length > 0 && typeof value[0] === "string") {
        setOwnProperty(
          result,
          key,
          value[0] === "buckets" ? parseBucketsValue(value) : parseStatsValue(value)
        );
      } else {
        setOwnProperty(result, key, parseAggregationArray(value));
      }
    } else {
      setOwnProperty(result, key, value);
    }
  }
  return result;
}
function coerceNumericString(value) {
  if (typeof value === "string" && value !== "" && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return value;
}
function parseStatsValue(arr) {
  const result = {};
  for (let i = 0; i < arr.length; i += 2) {
    const key = arr[i];
    const value = arr[i + 1];
    if (Array.isArray(value) && value.length > 0) {
      if (typeof value[0] === "string") {
        setOwnProperty(result, key, parseStatsValue(value));
      } else if (Array.isArray(value[0]) && typeof value[0][0] === "string") {
        setOwnProperty(
          result,
          key,
          value.map((item) => parseStatsValue(item))
        );
      } else {
        setOwnProperty(result, key, value);
      }
    } else {
      setOwnProperty(result, key, coerceNumericString(value));
    }
  }
  return result;
}
function parseBucketsValue(arr) {
  if (arr[0] === "buckets" && Array.isArray(arr[1])) {
    const result = {
      buckets: arr[1].map((bucket) => {
        const bucketObj = {};
        for (let i = 0; i < bucket.length; i += 2) {
          const key = bucket[i];
          const value = bucket[i + 1];
          setOwnProperty(
            bucketObj,
            key,
            Array.isArray(value) && value.length > 0 && typeof value[0] === "string" ? parseStatsValue(value) : value
          );
        }
        return bucketObj;
      })
    };
    for (let i = 2; i < arr.length; i += 2) {
      setOwnProperty(result, arr[i], arr[i + 1]);
    }
    return result;
  }
  return arr;
}
function buildQueryCommand(redisCommand, name, options) {
  const query = JSON.stringify(options?.filter ?? {});
  const command = [redisCommand, name, query];
  if (options?.limit !== void 0) {
    command.push("LIMIT", options.limit.toString());
  }
  if (options?.offset !== void 0) {
    command.push("OFFSET", options.offset.toString());
  }
  if (options?.select && Object.keys(options.select).length === 0) {
    command.push("NOCONTENT");
  }
  if (options) {
    if ("orderBy" in options && options.orderBy) {
      command.push("ORDERBY");
      for (const [field, direction] of Object.entries(options.orderBy)) {
        command.push(field, direction);
      }
    } else if ("scoreFunc" in options && options.scoreFunc) {
      command.push("SCOREFUNC", ...buildScoreFunc(options.scoreFunc));
    }
  }
  if (options?.highlight) {
    command.push(
      "HIGHLIGHT",
      "FIELDS",
      options.highlight.fields.length.toString(),
      ...options.highlight.fields
    );
    if (options.highlight.preTag && options.highlight.postTag) {
      command.push("TAGS", options.highlight.preTag, options.highlight.postTag);
    }
  }
  if (options?.select && Object.keys(options.select).length > 0) {
    command.push(
      "SELECT",
      Object.keys(options.select).length.toString(),
      ...Object.keys(options.select)
    );
  }
  return command;
}
function buildScoreFunc(scoreBy) {
  const result = [];
  if (typeof scoreBy === "string") {
    result.push("FIELDVALUE", scoreBy);
  } else if ("fields" in scoreBy) {
    if (scoreBy.combineMode) {
      result.push("COMBINEMODE", scoreBy.combineMode.toUpperCase());
    }
    if (scoreBy.scoreMode) {
      result.push("SCOREMODE", scoreBy.scoreMode.toUpperCase());
    }
    for (const field of scoreBy.fields) {
      result.push(...buildScoreFuncField(field));
    }
  } else {
    result.push(...buildScoreFuncField(scoreBy));
  }
  return result;
}
function buildScoreFuncField(field) {
  const result = [];
  if (typeof field === "string") {
    result.push("FIELDVALUE", field);
  } else {
    if (field.scoreMode) {
      result.push("SCOREMODE", field.scoreMode.toUpperCase());
    }
    result.push("FIELDVALUE", field.field);
    if (field.modifier) {
      result.push("MODIFIER", field.modifier.toUpperCase());
    }
    if (field.factor !== void 0) {
      result.push("FACTOR", field.factor.toString());
    }
    if (field.missing !== void 0) {
      result.push("MISSING", field.missing.toString());
    }
  }
  return result;
}
function buildCreateIndexCommand(params) {
  const { name, schema, dataType, language, skipInitialScan, existsOk } = params;
  let source;
  if (params.dataType === "stream") {
    source = ["ON", "STREAM", params.stream];
  } else {
    const prefixArray = Array.isArray(params.prefix) ? params.prefix : [params.prefix];
    source = [
      "ON",
      dataType.toUpperCase(),
      "PREFIX",
      prefixArray.length.toString(),
      ...prefixArray
    ];
  }
  const payload = [
    name,
    ...skipInitialScan ? ["SKIPINITIALSCAN"] : [],
    ...existsOk ? ["EXISTSOK"] : [],
    ...source,
    ...language ? ["LANGUAGE", language] : [],
    "SCHEMA"
  ];
  const fields = flattenSchema(schema);
  for (const field of fields) {
    payload.push(field.path, field.type);
    if (field.fast) {
      payload.push("FAST");
    }
    if (field.noTokenize) {
      payload.push("NOTOKENIZE");
    }
    if (field.noStem) {
      payload.push("NOSTEM");
    }
    if (field.from) {
      payload.push("FROM", field.from);
    }
  }
  return ["SEARCH.CREATE", ...payload];
}
function buildAggregateCommand(name, options) {
  const query = JSON.stringify(options?.filter ?? {});
  const aggregations = JSON.stringify(options.aggregations);
  return ["SEARCH.AGGREGATE", name, query, aggregations];
}
var SearchIndex = class {
  name;
  schema;
  client;
  constructor({ name, schema, client }) {
    this.name = name;
    this.schema = schema;
    this.client = client;
  }
  async waitIndexing() {
    const command = ["SEARCH.WAITINDEXING", this.name];
    return await new ExecCommand(command).exec(this.client);
  }
  async describe() {
    const command = ["SEARCH.DESCRIBE", this.name];
    const rawResult = await new ExecCommand(command).exec(
      this.client
    );
    if (!rawResult) return null;
    return deserializeDescribeResponse(rawResult);
  }
  async query(options) {
    const command = buildQueryCommand("SEARCH.QUERY", this.name, options);
    const rawResult = await new ExecCommand(command).exec(
      this.client
    );
    if (!rawResult) return rawResult;
    return deserializeQueryResponse(rawResult);
  }
  async aggregate(options) {
    const command = buildAggregateCommand(this.name, options);
    const rawResult = await new ExecCommand(
      command
    ).exec(this.client);
    return deserializeAggregateResponse(rawResult);
  }
  async count({
    filter
  }) {
    const command = buildQueryCommand("SEARCH.COUNT", this.name, {
      filter
    });
    const rawResult = await new ExecCommand(command).exec(
      this.client
    );
    return { count: parseCountResponse(rawResult) };
  }
  async drop() {
    const command = ["SEARCH.DROP", this.name];
    const result = await new ExecCommand(command).exec(this.client);
    return result;
  }
  async addAlias({ alias }) {
    const command = ["SEARCH.ALIASADD", alias, this.name];
    const result = await new ExecCommand(command).exec(this.client);
    return result;
  }
};
async function createIndex(client, params) {
  const { name, schema } = params;
  const createIndexCommand = buildCreateIndexCommand(params);
  await new ExecCommand(createIndexCommand).exec(client);
  return initIndex(client, { name, schema });
}
function initIndex(client, params) {
  const { name, schema } = params;
  return new SearchIndex({ name, schema, client });
}
async function listAliases(client) {
  const command = ["SEARCH.LISTALIASES"];
  const rawResult = await new ExecCommand(command).exec(client);
  if (rawResult === 0 || Array.isArray(rawResult) && rawResult.length === 0) {
    return {};
  }
  if (!Array.isArray(rawResult)) {
    return {};
  }
  const aliases = {};
  for (const pair of rawResult) {
    if (Array.isArray(pair) && pair.length === 2) {
      const [alias, index] = pair;
      setOwnProperty(aliases, alias, index);
    }
  }
  return aliases;
}
async function addAlias(client, { indexName, alias }) {
  const command = ["SEARCH.ALIASADD", alias, indexName];
  const result = await new ExecCommand(command).exec(client);
  return result;
}
async function delAlias(client, { alias }) {
  const command = ["SEARCH.ALIASDEL", alias];
  const result = await new ExecCommand(command).exec(client);
  return result;
}
function float32ToBase64(vector) {
  const bytes = new Uint8Array(vector.length * 4);
  const view = new DataView(bytes.buffer);
  for (const [i, value] of vector.entries()) {
    view.setFloat32(i * 4, value, true);
  }
  let binary = "";
  const chunkSize = 32768;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCodePoint(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
function serializeVector(vector) {
  if (Array.isArray(vector)) {
    return ["VALUES", vector.length, ...vector];
  }
  if (vector instanceof Float32Array) {
    return ["BASE64-FP32", float32ToBase64(vector)];
  }
  return ["BASE64-FP32", vector.base64];
}
function deserializeVectorValues(result) {
  if (result === null) {
    return null;
  }
  return result.map(Number);
}
function deserializeVectorQueryResponse(result) {
  return result.map(([id, score]) => ({ id: String(id), score: Number(score) }));
}
function deserializeVectorInfoResponse(result) {
  if (result === null) {
    return null;
  }
  const fields = Array.isArray(result) ? Object.fromEntries(
    Array.from({ length: Math.floor(result.length / 2) }, (_, i) => [
      String(result[i * 2]),
      result[i * 2 + 1]
    ])
  ) : result;
  return {
    dimension: Number(fields.dimension),
    metric: String(fields.metric).toUpperCase()
  };
}
var VectorAddCommand = class extends Command {
  constructor([index, id, vector], cmdOpts) {
    super(["VECTOR.ADD", index, id, ...serializeVector(vector)], cmdOpts);
  }
};
var VectorCountCommand = class extends Command {
  constructor([index], cmdOpts) {
    super(["VECTOR.COUNT", index], cmdOpts);
  }
};
var VectorCreateCommand = class extends Command {
  constructor([index, opts], cmdOpts) {
    const command = [
      "VECTOR.CREATE",
      index,
      "DIM",
      opts.dimension,
      "METRIC",
      opts.metric
    ];
    if (opts.existsOk) {
      command.push("EXISTSOK");
    }
    super(command, cmdOpts);
  }
};
var VectorDelCommand = class extends Command {
  constructor([index, id], cmdOpts) {
    super(["VECTOR.DEL", index, id], cmdOpts);
  }
};
var VectorDropCommand = class extends Command {
  constructor([index], cmdOpts) {
    super(["VECTOR.DROP", index], cmdOpts);
  }
};
var VectorGetCommand = class extends Command {
  constructor([index, id], cmdOpts) {
    super(["VECTOR.GET", index, id], {
      deserialize: deserializeVectorValues,
      ...cmdOpts
    });
  }
};
var VectorInfoCommand = class extends Command {
  constructor([index], cmdOpts) {
    super(["VECTOR.INFO", index], {
      deserialize: deserializeVectorInfoResponse,
      ...cmdOpts
    });
  }
};
var VectorQueryCommand = class extends Command {
  constructor([index, opts], cmdOpts) {
    const command = ["VECTOR.QUERY", index, "TOPK", opts.topK];
    if (opts.profile) {
      command.push("PROFILE", opts.profile);
    }
    command.push(...serializeVector(opts.vector));
    super(command, {
      deserialize: deserializeVectorQueryResponse,
      ...cmdOpts
    });
  }
};
var VectorIndex = class {
  name;
  client;
  commandOptions;
  constructor({ name, client, commandOptions }) {
    this.name = name;
    this.client = client;
    this.commandOptions = commandOptions;
  }
  /**
   * Adds a vector to the index, or overwrites the vector stored under `id`.
   *
   * @returns `1` if a new vector was inserted, `0` if an existing one was overwritten.
   */
  add(id, vector) {
    return new VectorAddCommand([this.name, id, vector], this.commandOptions).exec(this.client);
  }
  /**
   * Returns the vector stored under `id`, or `null` if it does not exist.
   */
  get(id) {
    return new VectorGetCommand([this.name, id], this.commandOptions).exec(this.client);
  }
  /**
   * Returns the `topK` nearest neighbours of the query vector.
   */
  query(options) {
    return new VectorQueryCommand([this.name, options], this.commandOptions).exec(this.client);
  }
  /**
   * Deletes the vector stored under `id`.
   *
   * @returns `1` if the vector existed and was removed, `0` otherwise.
   */
  delete(id) {
    return new VectorDelCommand([this.name, id], this.commandOptions).exec(this.client);
  }
  /**
   * Returns the number of vectors in the index.
   */
  count() {
    return new VectorCountCommand([this.name], this.commandOptions).exec(this.client);
  }
  /**
   * Returns the dimension and metric of the index, or `null` if it does not exist.
   */
  info() {
    return new VectorInfoCommand([this.name], this.commandOptions).exec(this.client);
  }
  /**
   * Drops the index and all vectors in it.
   *
   * @returns `1` if the index existed and was dropped, `0` otherwise.
   */
  drop() {
    return new VectorDropCommand([this.name], this.commandOptions).exec(this.client);
  }
};
async function createVectorIndex(client, { name, ...opts }, commandOptions) {
  await new VectorCreateCommand([name, opts], commandOptions).exec(client);
  return new VectorIndex({ name, client, commandOptions });
}
function initVectorIndex(client, name, commandOptions) {
  return new VectorIndex({ name, client, commandOptions });
}
function deserialize(result) {
  if (result.length === 0) {
    return null;
  }
  const obj = {};
  for (let i = 0; i < result.length; i += 2) {
    const key = result[i];
    const value = result[i + 1];
    try {
      setOwnProperty(obj, key, parseJSON(value));
    } catch {
      setOwnProperty(obj, key, value);
    }
  }
  return obj;
}
var HRandFieldCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["hrandfield", cmd[0]];
    if (typeof cmd[1] === "number") {
      command.push(cmd[1]);
    }
    if (cmd[2]) {
      command.push("WITHVALUES");
    }
    super(command, {
      // @ts-expect-error to silence compiler
      deserialize: cmd[2] ? (result) => deserialize(result) : opts?.deserialize,
      ...opts
    });
  }
};
var AppendCommand = class extends Command {
  constructor(cmd, opts) {
    super(["append", ...cmd], opts);
  }
};
var ArCountCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARCOUNT", ...cmd], opts);
  }
};
var ArDelCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARDEL", ...cmd], opts);
  }
};
var ArDelRangeCommand = class extends Command {
  constructor([key, ...ranges], opts) {
    super(["ARDELRANGE", key, ...ranges.flat()], opts);
  }
};
var ArGetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARGET", ...cmd], opts);
  }
};
var ArGetRangeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARGETRANGE", ...cmd], opts);
  }
};
var ArGrepCommand = class extends Command {
  constructor([key, start, end, opts], cmdOpts) {
    const command = ["ARGREP", key, start, end];
    for (const predicate of opts.predicates) {
      if ("exact" in predicate) {
        command.push("EXACT", predicate.exact);
      } else if ("match" in predicate) {
        command.push("MATCH", predicate.match);
      } else if ("glob" in predicate) {
        command.push("GLOB", predicate.glob);
      } else {
        command.push("RE", predicate.re);
      }
    }
    if (opts.combine) {
      command.push(opts.combine.toUpperCase());
    }
    if (opts.noCase) {
      command.push("NOCASE");
    }
    if (opts.withValues) {
      command.push("WITHVALUES");
    }
    if (opts.limit !== void 0) {
      command.push("LIMIT", opts.limit);
    }
    super(command, {
      deserialize: (result) => parseResponse(result).map(
        (item) => Array.isArray(item) ? [String(item[0]), item[1]] : String(item)
      ),
      ...cmdOpts
    });
  }
};
function toCamelCase(field) {
  return field.replaceAll(/-([a-z])/g, (_, char) => char.toUpperCase());
}
function deserializeArInfoResponse(result) {
  const entries = Array.isArray(result) ? Array.from({ length: Math.floor(result.length / 2) }, (_, i) => [
    result[i * 2],
    result[i * 2 + 1]
  ]) : Object.entries(result);
  const indexFields = /* @__PURE__ */ new Set(["len", "nextInsertIndex"]);
  const info = {};
  for (const [field, value] of entries) {
    const name = toCamelCase(String(field));
    if (indexFields.has(name)) {
      setOwnProperty(info, name, String(value));
      continue;
    }
    const numeric = typeof value === "number" ? value : Number(value);
    setOwnProperty(info, name, Number.isNaN(numeric) ? value : numeric);
  }
  return info;
}
var ArInfoCommand = class extends Command {
  constructor([key, opts], cmdOpts) {
    const command = ["ARINFO", key];
    if (opts?.full) {
      command.push("FULL");
    }
    super(command, {
      deserialize: deserializeArInfoResponse,
      ...cmdOpts
    });
  }
};
var ArInsertCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARINSERT", ...cmd], {
      deserialize: String,
      ...opts
    });
  }
};
var ArLastItemsCommand = class extends Command {
  constructor([key, count, opts], cmdOpts) {
    const command = ["ARLASTITEMS", key, count];
    if (opts?.rev) {
      command.push("REV");
    }
    super(command, cmdOpts);
  }
};
var ArLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARLEN", ...cmd], {
      deserialize: String,
      ...opts
    });
  }
};
var ArMGetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARMGET", ...cmd], opts);
  }
};
var ArMSetCommand = class extends Command {
  constructor([key, values], opts) {
    const pairs = Array.isArray(values) ? values : Object.entries(values);
    super(["ARMSET", key, ...pairs.flatMap(([index, value]) => [index, value])], opts);
  }
};
var ArNextCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARNEXT", ...cmd], {
      deserialize: (result) => result === null ? null : String(result),
      ...opts
    });
  }
};
var ArOpCommand = class extends Command {
  constructor([key, start, end, operation], opts) {
    const command = ["AROP", key, start, end];
    if (typeof operation === "string") {
      command.push(operation.toUpperCase());
    } else {
      command.push("MATCH", operation.match);
    }
    super(command, {
      deserialize: (result) => result === null ? null : Number(result),
      ...opts
    });
  }
};
var ArRingCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARRING", ...cmd], {
      deserialize: String,
      ...opts
    });
  }
};
var ArScanCommand = class extends Command {
  constructor([key, start, end, opts], cmdOpts) {
    const command = ["ARSCAN", key, start, end];
    if (opts?.limit !== void 0) {
      command.push("LIMIT", opts.limit);
    }
    super(command, {
      deserialize: (result) => parseResponse(result).map(([index, value]) => [
        String(index),
        value
      ]),
      ...cmdOpts
    });
  }
};
var ArSeekCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARSEEK", ...cmd], opts);
  }
};
var ArSetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ARSET", ...cmd], opts);
  }
};
var BitCountCommand = class extends Command {
  constructor([key, start, end], opts) {
    const command = ["bitcount", key];
    if (typeof start === "number") {
      command.push(start);
    }
    if (typeof end === "number") {
      command.push(end);
    }
    super(command, opts);
  }
};
var BitFieldCommand = class {
  constructor(args, client, opts, execOperation = (command) => command.exec(this.client)) {
    this.client = client;
    this.opts = opts;
    this.execOperation = execOperation;
    this.command = ["bitfield", ...args];
  }
  command;
  chain(...args) {
    this.command.push(...args);
    return this;
  }
  get(...args) {
    return this.chain("get", ...args);
  }
  set(...args) {
    return this.chain("set", ...args);
  }
  incrby(...args) {
    return this.chain("incrby", ...args);
  }
  overflow(overflow) {
    return this.chain("overflow", overflow);
  }
  exec() {
    const command = new Command(this.command, this.opts);
    return this.execOperation(command);
  }
};
var BitOpCommand = class extends Command {
  constructor(cmd, opts) {
    super(["bitop", ...cmd], opts);
  }
};
var BitPosCommand = class extends Command {
  constructor(cmd, opts) {
    super(["bitpos", ...cmd], opts);
  }
};
var ClientSetInfoCommand = class extends Command {
  constructor([attribute, value], opts) {
    super(["CLIENT", "SETINFO", attribute.toUpperCase(), value], opts);
  }
};
var CopyCommand = class extends Command {
  constructor([key, destinationKey, opts], commandOptions) {
    super(["COPY", key, destinationKey, ...opts?.replace ? ["REPLACE"] : []], {
      ...commandOptions,
      deserialize(result) {
        if (result > 0) {
          return "COPIED";
        }
        return "NOT_COPIED";
      }
    });
  }
};
var DBSizeCommand = class extends Command {
  constructor(opts) {
    super(["dbsize"], opts);
  }
};
var DecrCommand = class extends Command {
  constructor(cmd, opts) {
    super(["decr", ...cmd], opts);
  }
};
var DecrByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["decrby", ...cmd], opts);
  }
};
var DelCommand = class extends Command {
  constructor(cmd, opts) {
    super(["del", ...cmd], opts);
  }
};
var EchoCommand = class extends Command {
  constructor(cmd, opts) {
    super(["echo", ...cmd], opts);
  }
};
var EvalROCommand = class extends Command {
  constructor([script, keys, args], opts) {
    super(["eval_ro", script, keys.length, ...keys, ...args ?? []], opts);
  }
};
var EvalCommand = class extends Command {
  constructor([script, keys, args], opts) {
    super(["eval", script, keys.length, ...keys, ...args ?? []], opts);
  }
};
var EvalshaROCommand = class extends Command {
  constructor([sha, keys, args], opts) {
    super(["evalsha_ro", sha, keys.length, ...keys, ...args ?? []], opts);
  }
};
var EvalshaCommand = class extends Command {
  constructor([sha, keys, args], opts) {
    super(["evalsha", sha, keys.length, ...keys, ...args ?? []], opts);
  }
};
var ExistsCommand = class extends Command {
  constructor(cmd, opts) {
    super(["exists", ...cmd], opts);
  }
};
var ExpireCommand = class extends Command {
  constructor(cmd, opts) {
    super(["expire", ...cmd.filter((arg) => arg !== void 0)], opts);
  }
};
var ExpireAtCommand = class extends Command {
  constructor(cmd, opts) {
    super(["expireat", ...cmd], opts);
  }
};
var FCallCommand = class extends Command {
  constructor([functionName, keys, args], opts) {
    super(["fcall", functionName, ...keys ? [keys.length, ...keys] : [0], ...args ?? []], opts);
  }
};
var FCallRoCommand = class extends Command {
  constructor([functionName, keys, args], opts) {
    super(
      ["fcall_ro", functionName, ...keys ? [keys.length, ...keys] : [0], ...args ?? []],
      opts
    );
  }
};
var FlushAllCommand = class extends Command {
  constructor(args, opts) {
    const command = ["flushall"];
    if (args && args.length > 0 && args[0].async) {
      command.push("async");
    }
    super(command, opts);
  }
};
var FlushDBCommand = class extends Command {
  constructor([opts], cmdOpts) {
    const command = ["flushdb"];
    if (opts?.async) {
      command.push("async");
    }
    super(command, cmdOpts);
  }
};
var FunctionDeleteCommand = class extends Command {
  constructor([libraryName], opts) {
    super(["function", "delete", libraryName], opts);
  }
};
var FunctionFlushCommand = class extends Command {
  constructor(opts) {
    super(["function", "flush"], opts);
  }
};
var FunctionListCommand = class extends Command {
  constructor([args], opts) {
    const command = ["function", "list"];
    if (args?.libraryName) {
      command.push("libraryname", args.libraryName);
    }
    if (args?.withCode) {
      command.push("withcode");
    }
    super(command, { deserialize: deserialize2, ...opts });
  }
};
function deserialize2(result) {
  if (!Array.isArray(result)) return [];
  return result.map((libRaw) => {
    const lib = kvArrayToObject(libRaw);
    const functionsParsed = lib.functions.map(
      (fnRaw) => kvArrayToObject(fnRaw)
    );
    return {
      libraryName: lib.library_name,
      engine: lib.engine,
      functions: functionsParsed.map((fn) => ({
        name: fn.name,
        description: fn.description ?? void 0,
        flags: fn.flags
      })),
      libraryCode: lib.library_code
    };
  });
}
var FunctionLoadCommand = class extends Command {
  constructor([args], opts) {
    super(["function", "load", ...args.replace ? ["replace"] : [], args.code], opts);
  }
};
var FunctionStatsCommand = class extends Command {
  constructor(opts) {
    super(["function", "stats"], { deserialize: deserialize3, ...opts });
  }
};
function deserialize3(result) {
  const rawEngines = kvArrayToObject(kvArrayToObject(result).engines);
  const parsedEngines = Object.fromEntries(
    Object.entries(rawEngines).map(([key, value]) => [key, kvArrayToObject(value)])
  );
  const final = {
    engines: Object.fromEntries(
      Object.entries(parsedEngines).map(([key, value]) => [
        key,
        {
          librariesCount: value.libraries_count,
          functionsCount: value.functions_count
        }
      ])
    )
  };
  return final;
}
var GeoAddCommand = class extends Command {
  constructor([key, arg1, ...arg2], opts) {
    const command = ["geoadd", key];
    if ("nx" in arg1 && arg1.nx) {
      command.push("nx");
    } else if ("xx" in arg1 && arg1.xx) {
      command.push("xx");
    }
    if ("ch" in arg1 && arg1.ch) {
      command.push("ch");
    }
    if ("latitude" in arg1) {
      command.push(arg1.longitude, arg1.latitude, arg1.member);
    }
    command.push(
      ...arg2.flatMap(({ latitude, longitude, member }) => [longitude, latitude, member])
    );
    super(command, opts);
  }
};
var GeoDistCommand = class extends Command {
  constructor([key, member1, member2, unit = "M"], opts) {
    super(["GEODIST", key, member1, member2, unit], opts);
  }
};
var GeoHashCommand = class extends Command {
  constructor(cmd, opts) {
    const [key] = cmd;
    const members = Array.isArray(cmd[1]) ? cmd[1] : cmd.slice(1);
    super(["GEOHASH", key, ...members], opts);
  }
};
var GeoPosCommand = class extends Command {
  constructor(cmd, opts) {
    const [key] = cmd;
    const members = Array.isArray(cmd[1]) ? cmd[1] : cmd.slice(1);
    super(["GEOPOS", key, ...members], {
      deserialize: (result) => transform(result),
      ...opts
    });
  }
};
function transform(result) {
  const final = [];
  for (const pos of result) {
    if (!pos?.[0] || !pos?.[1]) {
      continue;
    }
    final.push({ lng: Number.parseFloat(pos[0]), lat: Number.parseFloat(pos[1]) });
  }
  return final;
}
var GeoSearchCommand = class extends Command {
  constructor([key, centerPoint, shape, order, opts], commandOptions) {
    const command = ["GEOSEARCH", key];
    if (centerPoint.type === "FROMMEMBER" || centerPoint.type === "frommember") {
      command.push(centerPoint.type, centerPoint.member);
    }
    if (centerPoint.type === "FROMLONLAT" || centerPoint.type === "fromlonlat") {
      command.push(centerPoint.type, centerPoint.coordinate.lon, centerPoint.coordinate.lat);
    }
    if (shape.type === "BYRADIUS" || shape.type === "byradius") {
      command.push(shape.type, shape.radius, shape.radiusType);
    }
    if (shape.type === "BYBOX" || shape.type === "bybox") {
      command.push(shape.type, shape.rect.width, shape.rect.height, shape.rectType);
    }
    command.push(order);
    if (opts?.count) {
      command.push("COUNT", opts.count.limit, ...opts.count.any ? ["ANY"] : []);
    }
    const transform2 = (result) => {
      if (!opts?.withCoord && !opts?.withDist && !opts?.withHash) {
        return result.map((member) => {
          try {
            return { member: parseJSON(member) };
          } catch {
            return { member };
          }
        });
      }
      return result.map((members) => {
        let counter = 1;
        const obj = {};
        try {
          obj.member = parseJSON(members[0]);
        } catch {
          obj.member = members[0];
        }
        if (opts.withDist) {
          obj.dist = Number.parseFloat(members[counter++]);
        }
        if (opts.withHash) {
          obj.hash = members[counter++].toString();
        }
        if (opts.withCoord) {
          obj.coord = {
            long: Number.parseFloat(members[counter][0]),
            lat: Number.parseFloat(members[counter][1])
          };
        }
        return obj;
      });
    };
    super(
      [
        ...command,
        ...opts?.withCoord ? ["WITHCOORD"] : [],
        ...opts?.withDist ? ["WITHDIST"] : [],
        ...opts?.withHash ? ["WITHHASH"] : []
      ],
      {
        deserialize: transform2,
        ...commandOptions
      }
    );
  }
};
var GeoSearchStoreCommand = class extends Command {
  constructor([destination, key, centerPoint, shape, order, opts], commandOptions) {
    const command = ["GEOSEARCHSTORE", destination, key];
    if (centerPoint.type === "FROMMEMBER" || centerPoint.type === "frommember") {
      command.push(centerPoint.type, centerPoint.member);
    }
    if (centerPoint.type === "FROMLONLAT" || centerPoint.type === "fromlonlat") {
      command.push(centerPoint.type, centerPoint.coordinate.lon, centerPoint.coordinate.lat);
    }
    if (shape.type === "BYRADIUS" || shape.type === "byradius") {
      command.push(shape.type, shape.radius, shape.radiusType);
    }
    if (shape.type === "BYBOX" || shape.type === "bybox") {
      command.push(shape.type, shape.rect.width, shape.rect.height, shape.rectType);
    }
    command.push(order);
    if (opts?.count) {
      command.push("COUNT", opts.count.limit, ...opts.count.any ? ["ANY"] : []);
    }
    super([...command, ...opts?.storeDist ? ["STOREDIST"] : []], commandOptions);
  }
};
var GetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["get", ...cmd], opts);
  }
};
var GetBitCommand = class extends Command {
  constructor(cmd, opts) {
    super(["getbit", ...cmd], opts);
  }
};
var GetDelCommand = class extends Command {
  constructor(cmd, opts) {
    super(["getdel", ...cmd], opts);
  }
};
var GetExCommand = class extends Command {
  constructor([key, opts], cmdOpts) {
    const command = ["getex", key];
    if (opts) {
      if ("ex" in opts && typeof opts.ex === "number") {
        command.push("ex", opts.ex);
      } else if ("px" in opts && typeof opts.px === "number") {
        command.push("px", opts.px);
      } else if ("exat" in opts && typeof opts.exat === "number") {
        command.push("exat", opts.exat);
      } else if ("pxat" in opts && typeof opts.pxat === "number") {
        command.push("pxat", opts.pxat);
      } else if ("persist" in opts && opts.persist) {
        command.push("persist");
      }
    }
    super(command, cmdOpts);
  }
};
var GetRangeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["getrange", ...cmd], opts);
  }
};
var GetSetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["getset", ...cmd], opts);
  }
};
var HDelCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hdel", ...cmd], opts);
  }
};
var HExistsCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hexists", ...cmd], opts);
  }
};
var HExpireCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields, seconds, option] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(
      [
        "hexpire",
        key,
        seconds,
        ...option ? [option] : [],
        "FIELDS",
        fieldArray.length,
        ...fieldArray
      ],
      opts
    );
  }
};
var HExpireAtCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields, timestamp, option] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(
      [
        "hexpireat",
        key,
        timestamp,
        ...option ? [option] : [],
        "FIELDS",
        fieldArray.length,
        ...fieldArray
      ],
      opts
    );
  }
};
var HExpireTimeCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(["hexpiretime", key, "FIELDS", fieldArray.length, ...fieldArray], opts);
  }
};
var HPersistCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(["hpersist", key, "FIELDS", fieldArray.length, ...fieldArray], opts);
  }
};
var HPExpireCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields, milliseconds, option] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(
      [
        "hpexpire",
        key,
        milliseconds,
        ...option ? [option] : [],
        "FIELDS",
        fieldArray.length,
        ...fieldArray
      ],
      opts
    );
  }
};
var HPExpireAtCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields, timestamp, option] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(
      [
        "hpexpireat",
        key,
        timestamp,
        ...option ? [option] : [],
        "FIELDS",
        fieldArray.length,
        ...fieldArray
      ],
      opts
    );
  }
};
var HPExpireTimeCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(["hpexpiretime", key, "FIELDS", fieldArray.length, ...fieldArray], opts);
  }
};
var HPTtlCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(["hpttl", key, "FIELDS", fieldArray.length, ...fieldArray], opts);
  }
};
var HGetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hget", ...cmd], opts);
  }
};
function deserialize4(result) {
  if (result.length === 0) {
    return null;
  }
  const obj = {};
  for (let i = 0; i < result.length; i += 2) {
    const key = result[i];
    const value = result[i + 1];
    try {
      const valueIsNumberAndNotSafeInteger = !Number.isNaN(Number(value)) && !Number.isSafeInteger(Number(value));
      setOwnProperty(obj, key, valueIsNumberAndNotSafeInteger ? value : parseJSON(value));
    } catch {
      setOwnProperty(obj, key, value);
    }
  }
  return obj;
}
var HGetAllCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hgetall", ...cmd], {
      deserialize: (result) => deserialize4(result),
      ...opts
    });
  }
};
function deserialize5(fields, result) {
  if (result.every((field) => field === null)) {
    return null;
  }
  const obj = {};
  for (const [i, field] of fields.entries()) {
    try {
      setOwnProperty(obj, field, parseJSON(result[i]));
    } catch {
      setOwnProperty(obj, field, result[i]);
    }
  }
  return obj;
}
var HMGetCommand = class extends Command {
  constructor([key, ...fields], opts) {
    super(["hmget", key, ...fields], {
      deserialize: (result) => deserialize5(fields, result),
      ...opts
    });
  }
};
var HGetDelCommand = class extends Command {
  constructor([key, ...fields], opts) {
    super(["hgetdel", key, "FIELDS", fields.length, ...fields], {
      deserialize: (result) => deserialize5(fields.map(String), result),
      ...opts
    });
  }
};
var HGetExCommand = class extends Command {
  constructor([key, opts, ...fields], cmdOpts) {
    const command = ["hgetex", key];
    if ("ex" in opts && typeof opts.ex === "number") {
      command.push("EX", opts.ex);
    } else if ("px" in opts && typeof opts.px === "number") {
      command.push("PX", opts.px);
    } else if ("exat" in opts && typeof opts.exat === "number") {
      command.push("EXAT", opts.exat);
    } else if ("pxat" in opts && typeof opts.pxat === "number") {
      command.push("PXAT", opts.pxat);
    } else if ("persist" in opts && opts.persist) {
      command.push("PERSIST");
    }
    command.push("FIELDS", fields.length, ...fields);
    super(command, {
      deserialize: (result) => deserialize5(fields.map(String), result),
      ...cmdOpts
    });
  }
};
var HIncrByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hincrby", ...cmd], opts);
  }
};
var HIncrByFloatCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hincrbyfloat", ...cmd], opts);
  }
};
var HKeysCommand = class extends Command {
  constructor([key], opts) {
    super(["hkeys", key], opts);
  }
};
var HLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hlen", ...cmd], opts);
  }
};
var HMSetCommand = class extends Command {
  constructor([key, kv], opts) {
    super(["hmset", key, ...Object.entries(kv).flatMap(([field, value]) => [field, value])], opts);
  }
};
var HScanCommand = class extends Command {
  constructor([key, cursor, cmdOpts], opts) {
    const command = ["hscan", key, cursor];
    if (typeof cmdOpts?.match === "string") {
      command.push("match", cmdOpts.match);
    }
    if (typeof cmdOpts?.count === "number") {
      command.push("count", cmdOpts.count);
    }
    super(command, {
      deserialize: deserializeScanResponse,
      ...opts
    });
  }
};
var HSetCommand = class extends Command {
  constructor([key, kv], opts) {
    super(["hset", key, ...Object.entries(kv).flatMap(([field, value]) => [field, value])], opts);
  }
};
var HSetExCommand = class extends Command {
  constructor([key, opts, kv], cmdOpts) {
    const command = ["hsetex", key];
    if (opts.conditional) {
      command.push(opts.conditional.toUpperCase());
    }
    if (opts.expiration) {
      if ("ex" in opts.expiration && typeof opts.expiration.ex === "number") {
        command.push("EX", opts.expiration.ex);
      } else if ("px" in opts.expiration && typeof opts.expiration.px === "number") {
        command.push("PX", opts.expiration.px);
      } else if ("exat" in opts.expiration && typeof opts.expiration.exat === "number") {
        command.push("EXAT", opts.expiration.exat);
      } else if ("pxat" in opts.expiration && typeof opts.expiration.pxat === "number") {
        command.push("PXAT", opts.expiration.pxat);
      } else if ("keepttl" in opts.expiration && opts.expiration.keepttl) {
        command.push("KEEPTTL");
      }
    }
    const entries = Object.entries(kv);
    command.push("FIELDS", entries.length);
    for (const [field, value] of entries) {
      command.push(field, value);
    }
    super(command, cmdOpts);
  }
};
var HSetNXCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hsetnx", ...cmd], opts);
  }
};
var HStrLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hstrlen", ...cmd], opts);
  }
};
var HTtlCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, fields] = cmd;
    const fieldArray = Array.isArray(fields) ? fields : [fields];
    super(["httl", key, "FIELDS", fieldArray.length, ...fieldArray], opts);
  }
};
var HValsCommand = class extends Command {
  constructor(cmd, opts) {
    super(["hvals", ...cmd], opts);
  }
};
var IncrCommand = class extends Command {
  constructor(cmd, opts) {
    super(["incr", ...cmd], opts);
  }
};
var IncrByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["incrby", ...cmd], opts);
  }
};
var IncrByFloatCommand = class extends Command {
  constructor(cmd, opts) {
    super(["incrbyfloat", ...cmd], opts);
  }
};
var JsonArrAppendCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.ARRAPPEND", ...cmd], opts);
  }
};
var JsonArrIndexCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.ARRINDEX", ...cmd], opts);
  }
};
var JsonArrInsertCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.ARRINSERT", ...cmd], opts);
  }
};
var JsonArrLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.ARRLEN", cmd[0], cmd[1] ?? "$"], opts);
  }
};
var JsonArrPopCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.ARRPOP", ...cmd], opts);
  }
};
var JsonArrTrimCommand = class extends Command {
  constructor(cmd, opts) {
    const path3 = cmd[1] ?? "$";
    const start = cmd[2] ?? 0;
    const stop = cmd[3] ?? 0;
    super(["JSON.ARRTRIM", cmd[0], path3, start, stop], opts);
  }
};
var JsonClearCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.CLEAR", ...cmd], opts);
  }
};
var JsonDelCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.DEL", ...cmd], opts);
  }
};
var JsonForgetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.FORGET", ...cmd], opts);
  }
};
var JsonGetCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["JSON.GET"];
    if (typeof cmd[1] === "string") {
      command.push(...cmd);
    } else {
      command.push(cmd[0]);
      if (cmd[1]) {
        if (cmd[1].indent) {
          command.push("INDENT", cmd[1].indent);
        }
        if (cmd[1].newline) {
          command.push("NEWLINE", cmd[1].newline);
        }
        if (cmd[1].space) {
          command.push("SPACE", cmd[1].space);
        }
      }
      command.push(...cmd.slice(2));
    }
    super(command, opts);
  }
};
var JsonMergeCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["JSON.MERGE", ...cmd];
    super(command, opts);
  }
};
var JsonMGetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.MGET", ...cmd[0], cmd[1]], opts);
  }
};
var JsonMSetCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["JSON.MSET"];
    for (const c of cmd) {
      command.push(c.key, c.path, c.value);
    }
    super(command, opts);
  }
};
var JsonNumIncrByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.NUMINCRBY", ...cmd], opts);
  }
};
var JsonNumMultByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.NUMMULTBY", ...cmd], opts);
  }
};
var JsonObjKeysCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.OBJKEYS", ...cmd], opts);
  }
};
var JsonObjLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.OBJLEN", ...cmd], opts);
  }
};
var JsonRespCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.RESP", ...cmd], opts);
  }
};
var JsonSetCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["JSON.SET", cmd[0], cmd[1], cmd[2]];
    if (cmd[3]) {
      if (cmd[3].nx) {
        command.push("NX");
      } else if (cmd[3].xx) {
        command.push("XX");
      }
    }
    super(command, opts);
  }
};
var JsonStrAppendCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.STRAPPEND", ...cmd], opts);
  }
};
var JsonStrLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.STRLEN", ...cmd], opts);
  }
};
var JsonToggleCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.TOGGLE", ...cmd], opts);
  }
};
var JsonTypeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["JSON.TYPE", ...cmd], opts);
  }
};
var KeysCommand = class extends Command {
  constructor(cmd, opts) {
    super(["keys", ...cmd], opts);
  }
};
var LIndexCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lindex", ...cmd], opts);
  }
};
var LInsertCommand = class extends Command {
  constructor(cmd, opts) {
    super(["linsert", ...cmd], opts);
  }
};
var LLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["llen", ...cmd], opts);
  }
};
var LMoveCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lmove", ...cmd], opts);
  }
};
var LmPopCommand = class extends Command {
  constructor(cmd, opts) {
    const [numkeys, keys, direction, count] = cmd;
    super(
      [
        "LMPOP",
        numkeys,
        ...keys,
        direction,
        ...typeof count === "number" ? ["COUNT", count] : []
      ],
      opts
    );
  }
};
var LPopCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lpop", ...cmd], opts);
  }
};
var LPosCommand = class extends Command {
  constructor(cmd, opts) {
    const args = ["lpos", cmd[0], cmd[1]];
    if (typeof cmd[2]?.rank === "number") {
      args.push("rank", cmd[2].rank);
    }
    if (typeof cmd[2]?.count === "number") {
      args.push("count", cmd[2].count);
    }
    if (typeof cmd[2]?.maxLen === "number") {
      args.push("maxLen", cmd[2].maxLen);
    }
    super(args, opts);
  }
};
var LPushCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lpush", ...cmd], opts);
  }
};
var LPushXCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lpushx", ...cmd], opts);
  }
};
var LRangeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lrange", ...cmd], opts);
  }
};
var LRemCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lrem", ...cmd], opts);
  }
};
var LSetCommand = class extends Command {
  constructor(cmd, opts) {
    super(["lset", ...cmd], opts);
  }
};
var LTrimCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ltrim", ...cmd], opts);
  }
};
var MGetCommand = class extends Command {
  constructor(cmd, opts) {
    const keys = Array.isArray(cmd[0]) ? cmd[0] : cmd;
    super(["mget", ...keys], opts);
  }
};
var MSetCommand = class extends Command {
  constructor([kv], opts) {
    super(["mset", ...Object.entries(kv).flatMap(([key, value]) => [key, value])], opts);
  }
};
var MSetNXCommand = class extends Command {
  constructor([kv], opts) {
    super(["msetnx", ...Object.entries(kv).flat()], opts);
  }
};
var PersistCommand = class extends Command {
  constructor(cmd, opts) {
    super(["persist", ...cmd], opts);
  }
};
var PExpireCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pexpire", ...cmd], opts);
  }
};
var PExpireAtCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pexpireat", ...cmd], opts);
  }
};
var PfAddCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pfadd", ...cmd], opts);
  }
};
var PfCountCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pfcount", ...cmd], opts);
  }
};
var PfMergeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pfmerge", ...cmd], opts);
  }
};
var PingCommand = class extends Command {
  constructor(cmd, opts) {
    const command = ["ping"];
    if (cmd?.[0] !== void 0) {
      command.push(cmd[0]);
    }
    super(command, opts);
  }
};
var PSetEXCommand = class extends Command {
  constructor(cmd, opts) {
    super(["psetex", ...cmd], opts);
  }
};
var PTtlCommand = class extends Command {
  constructor(cmd, opts) {
    super(["pttl", ...cmd], opts);
  }
};
var PublishCommand = class extends Command {
  constructor(cmd, opts) {
    super(["publish", ...cmd], opts);
  }
};
var RandomKeyCommand = class extends Command {
  constructor(opts) {
    super(["randomkey"], opts);
  }
};
var RenameCommand = class extends Command {
  constructor(cmd, opts) {
    super(["rename", ...cmd], opts);
  }
};
var RenameNXCommand = class extends Command {
  constructor(cmd, opts) {
    super(["renamenx", ...cmd], opts);
  }
};
var RPopCommand = class extends Command {
  constructor(cmd, opts) {
    super(["rpop", ...cmd], opts);
  }
};
var RPushCommand = class extends Command {
  constructor(cmd, opts) {
    super(["rpush", ...cmd], opts);
  }
};
var RPushXCommand = class extends Command {
  constructor(cmd, opts) {
    super(["rpushx", ...cmd], opts);
  }
};
var SAddCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sadd", ...cmd], opts);
  }
};
var ScanCommand = class extends Command {
  constructor([cursor, opts], cmdOpts) {
    const command = ["scan", cursor];
    if (typeof opts?.match === "string") {
      command.push("match", opts.match);
    }
    if (typeof opts?.count === "number") {
      command.push("count", opts.count);
    }
    if (opts && "withType" in opts && opts.withType === true) {
      command.push("withtype");
    } else if (opts && "type" in opts && opts.type && opts.type.length > 0) {
      command.push("type", opts.type);
    }
    super(command, {
      // @ts-expect-error ignore types here
      deserialize: opts?.withType ? deserializeScanWithTypesResponse : deserializeScanResponse,
      ...cmdOpts
    });
  }
};
var SCardCommand = class extends Command {
  constructor(cmd, opts) {
    super(["scard", ...cmd], opts);
  }
};
var ScriptExistsCommand = class extends Command {
  constructor(hashes, opts) {
    super(["script", "exists", ...hashes], {
      deserialize: (result) => result,
      ...opts
    });
  }
};
var ScriptFlushCommand = class extends Command {
  constructor([opts], cmdOpts) {
    const cmd = ["script", "flush"];
    if (opts?.sync) {
      cmd.push("sync");
    } else if (opts?.async) {
      cmd.push("async");
    }
    super(cmd, cmdOpts);
  }
};
var ScriptLoadCommand = class extends Command {
  constructor(args, opts) {
    super(["script", "load", ...args], opts);
  }
};
var SDiffCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sdiff", ...cmd], opts);
  }
};
var SDiffStoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sdiffstore", ...cmd], opts);
  }
};
var SetCommand = class extends Command {
  constructor([key, value, opts], cmdOpts) {
    const command = ["set", key, value];
    if (opts) {
      if ("nx" in opts && opts.nx) {
        command.push("nx");
      } else if ("xx" in opts && opts.xx) {
        command.push("xx");
      }
      if ("get" in opts && opts.get) {
        command.push("get");
      }
      if ("ex" in opts && typeof opts.ex === "number") {
        command.push("ex", opts.ex);
      } else if ("px" in opts && typeof opts.px === "number") {
        command.push("px", opts.px);
      } else if ("exat" in opts && typeof opts.exat === "number") {
        command.push("exat", opts.exat);
      } else if ("pxat" in opts && typeof opts.pxat === "number") {
        command.push("pxat", opts.pxat);
      } else if ("keepTtl" in opts && opts.keepTtl) {
        command.push("keepTtl");
      }
    }
    super(command, cmdOpts);
  }
};
var SetBitCommand = class extends Command {
  constructor(cmd, opts) {
    super(["setbit", ...cmd], opts);
  }
};
var SetExCommand = class extends Command {
  constructor(cmd, opts) {
    super(["setex", ...cmd], opts);
  }
};
var SetNxCommand = class extends Command {
  constructor(cmd, opts) {
    super(["setnx", ...cmd], opts);
  }
};
var SetRangeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["setrange", ...cmd], opts);
  }
};
var SInterCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sinter", ...cmd], opts);
  }
};
var SInterCardCommand = class extends Command {
  constructor(cmd, cmdOpts) {
    const [keys, opts] = cmd;
    const command = ["sintercard", keys.length, ...keys];
    if (opts?.limit !== void 0) {
      command.push("LIMIT", opts.limit);
    }
    super(command, cmdOpts);
  }
};
var SInterStoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sinterstore", ...cmd], opts);
  }
};
var SIsMemberCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sismember", ...cmd], opts);
  }
};
var SMembersCommand = class extends Command {
  constructor(cmd, opts) {
    super(["smembers", ...cmd], opts);
  }
};
var SMIsMemberCommand = class extends Command {
  constructor(cmd, opts) {
    super(["smismember", cmd[0], ...cmd[1]], opts);
  }
};
var SMoveCommand = class extends Command {
  constructor(cmd, opts) {
    super(["smove", ...cmd], opts);
  }
};
var SPopCommand = class extends Command {
  constructor([key, count], opts) {
    const command = ["spop", key];
    if (typeof count === "number") {
      command.push(count);
    }
    super(command, opts);
  }
};
var SRandMemberCommand = class extends Command {
  constructor([key, count], opts) {
    const command = ["srandmember", key];
    if (typeof count === "number") {
      command.push(count);
    }
    super(command, opts);
  }
};
var SRemCommand = class extends Command {
  constructor(cmd, opts) {
    super(["srem", ...cmd], opts);
  }
};
var SScanCommand = class extends Command {
  constructor([key, cursor, opts], cmdOpts) {
    const command = ["sscan", key, cursor];
    if (typeof opts?.match === "string") {
      command.push("match", opts.match);
    }
    if (typeof opts?.count === "number") {
      command.push("count", opts.count);
    }
    super(command, {
      deserialize: deserializeScanResponse,
      ...cmdOpts
    });
  }
};
var StrLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["strlen", ...cmd], opts);
  }
};
var SUnionCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sunion", ...cmd], opts);
  }
};
var SUnionStoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["sunionstore", ...cmd], opts);
  }
};
var TimeCommand = class extends Command {
  constructor(opts) {
    super(["time"], opts);
  }
};
var TouchCommand = class extends Command {
  constructor(cmd, opts) {
    super(["touch", ...cmd], opts);
  }
};
var TtlCommand = class extends Command {
  constructor(cmd, opts) {
    super(["ttl", ...cmd], opts);
  }
};
var TypeCommand = class extends Command {
  constructor(cmd, opts) {
    super(["type", ...cmd], opts);
  }
};
var UnlinkCommand = class extends Command {
  constructor(cmd, opts) {
    super(["unlink", ...cmd], opts);
  }
};
var XAckCommand = class extends Command {
  constructor([key, group, id], opts) {
    const ids = Array.isArray(id) ? [...id] : [id];
    super(["XACK", key, group, ...ids], opts);
  }
};
var XAckDelCommand = class extends Command {
  constructor([key, group, opts, ...ids], cmdOpts) {
    const command = ["XACKDEL", key, group];
    command.push(opts.toUpperCase(), "IDS", ids.length, ...ids);
    super(command, cmdOpts);
  }
};
var XAddCommand = class extends Command {
  constructor([key, id, entries, opts], commandOptions) {
    const command = ["XADD", key];
    if (opts) {
      if (opts.nomkStream) {
        command.push("NOMKSTREAM");
      }
      if (opts.trim) {
        command.push(opts.trim.type, opts.trim.comparison, opts.trim.threshold);
        if (opts.trim.limit !== void 0) {
          command.push("LIMIT", opts.trim.limit);
        }
      }
    }
    command.push(id);
    for (const [k, v] of Object.entries(entries)) {
      command.push(k, v);
    }
    super(command, commandOptions);
  }
};
var XAutoClaim = class extends Command {
  constructor([key, group, consumer, minIdleTime, start, options], opts) {
    const commands = [];
    if (typeof options?.count === "number") {
      commands.push("COUNT", options.count);
    }
    if (options?.justId) {
      commands.push("JUSTID");
    }
    super(["XAUTOCLAIM", key, group, consumer, minIdleTime, start, ...commands], opts);
  }
};
var XClaimCommand = class extends Command {
  constructor([key, group, consumer, minIdleTime, id, options], opts) {
    const ids = Array.isArray(id) ? [...id] : [id];
    const commands = [];
    if (options?.idleMS !== void 0) {
      commands.push("IDLE", options.idleMS);
    }
    if (options?.timeMS !== void 0) {
      commands.push("TIME", options.timeMS);
    }
    if (options?.retryCount !== void 0) {
      commands.push("RETRYCOUNT", options.retryCount);
    }
    if (options?.force) {
      commands.push("FORCE");
    }
    if (options?.justId) {
      commands.push("JUSTID");
    }
    if (options?.lastId) {
      commands.push("LASTID", options.lastId);
    }
    super(["XCLAIM", key, group, consumer, minIdleTime, ...ids, ...commands], opts);
  }
};
var XDelCommand = class extends Command {
  constructor([key, ids], opts) {
    const cmds = Array.isArray(ids) ? [...ids] : [ids];
    super(["XDEL", key, ...cmds], opts);
  }
};
var XDelExCommand = class extends Command {
  constructor([key, opts, ...ids], cmdOpts) {
    const command = ["XDELEX", key];
    if (opts) {
      command.push(opts.toUpperCase());
    }
    command.push("IDS", ids.length, ...ids);
    super(command, cmdOpts);
  }
};
var XGroupCommand = class extends Command {
  constructor([key, opts], commandOptions) {
    const command = ["XGROUP"];
    switch (opts.type) {
      case "CREATE": {
        command.push("CREATE", key, opts.group, opts.id);
        if (opts.options) {
          if (opts.options.MKSTREAM) {
            command.push("MKSTREAM");
          }
          if (opts.options.ENTRIESREAD !== void 0) {
            command.push("ENTRIESREAD", opts.options.ENTRIESREAD.toString());
          }
        }
        break;
      }
      case "CREATECONSUMER": {
        command.push("CREATECONSUMER", key, opts.group, opts.consumer);
        break;
      }
      case "DELCONSUMER": {
        command.push("DELCONSUMER", key, opts.group, opts.consumer);
        break;
      }
      case "DESTROY": {
        command.push("DESTROY", key, opts.group);
        break;
      }
      case "SETID": {
        command.push("SETID", key, opts.group, opts.id);
        if (opts.options?.ENTRIESREAD !== void 0) {
          command.push("ENTRIESREAD", opts.options.ENTRIESREAD.toString());
        }
        break;
      }
      default: {
        throw new Error("Invalid XGROUP");
      }
    }
    super(command, commandOptions);
  }
};
var XInfoCommand = class extends Command {
  constructor([key, options], opts) {
    const cmds = [];
    if (options.type === "CONSUMERS") {
      cmds.push("CONSUMERS", key, options.group);
    } else {
      cmds.push("GROUPS", key);
    }
    super(["XINFO", ...cmds], opts);
  }
};
var XLenCommand = class extends Command {
  constructor(cmd, opts) {
    super(["XLEN", ...cmd], opts);
  }
};
var XPendingCommand = class extends Command {
  constructor([key, group, start, end, count, options], opts) {
    const consumers = options?.consumer === void 0 ? [] : Array.isArray(options.consumer) ? [...options.consumer] : [options.consumer];
    super(
      [
        "XPENDING",
        key,
        group,
        ...options?.idleTime ? ["IDLE", options.idleTime] : [],
        start,
        end,
        count,
        ...consumers
      ],
      opts
    );
  }
};
function deserialize6(result) {
  const obj = {};
  for (const e of result) {
    for (let i = 0; i < e.length; i += 2) {
      const streamId = e[i];
      const entries = e[i + 1];
      if (!Object.prototype.hasOwnProperty.call(obj, streamId)) {
        setOwnProperty(obj, streamId, {});
      }
      for (let j = 0; j < entries.length; j += 2) {
        const field = entries[j];
        const value = entries[j + 1];
        try {
          setOwnProperty(obj[streamId], field, parseJSON(value));
        } catch {
          setOwnProperty(obj[streamId], field, value);
        }
      }
    }
  }
  return obj;
}
var XRangeCommand = class extends Command {
  constructor([key, start, end, count], opts) {
    const command = ["XRANGE", key, start, end];
    if (typeof count === "number") {
      command.push("COUNT", count);
    }
    super(command, {
      deserialize: (result) => deserialize6(result),
      ...opts
    });
  }
};
var UNBALANCED_XREAD_ERR = "ERR Unbalanced XREAD list of streams: for each stream key an ID or '$' must be specified";
var XReadCommand = class extends Command {
  constructor([key, id, options], opts) {
    if (Array.isArray(key) && Array.isArray(id) && key.length !== id.length) {
      throw new Error(UNBALANCED_XREAD_ERR);
    }
    const commands = [];
    if (typeof options?.count === "number") {
      commands.push("COUNT", options.count);
    }
    if (typeof options?.blockMS === "number") {
      commands.push("BLOCK", options.blockMS);
    }
    commands.push(
      "STREAMS",
      ...Array.isArray(key) ? [...key] : [key],
      ...Array.isArray(id) ? [...id] : [id]
    );
    super(["XREAD", ...commands], opts);
  }
};
var UNBALANCED_XREADGROUP_ERR = "ERR Unbalanced XREADGROUP list of streams: for each stream key an ID or '$' must be specified";
var XReadGroupCommand = class extends Command {
  constructor([group, consumer, key, id, options], opts) {
    if (Array.isArray(key) && Array.isArray(id) && key.length !== id.length) {
      throw new Error(UNBALANCED_XREADGROUP_ERR);
    }
    const commands = [];
    if (typeof options?.count === "number") {
      commands.push("COUNT", options.count);
    }
    if (typeof options?.blockMS === "number") {
      commands.push("BLOCK", options.blockMS);
    }
    if (typeof options?.NOACK === "boolean" && options.NOACK) {
      commands.push("NOACK");
    }
    commands.push(
      "STREAMS",
      ...Array.isArray(key) ? [...key] : [key],
      ...Array.isArray(id) ? [...id] : [id]
    );
    super(["XREADGROUP", "GROUP", group, consumer, ...commands], opts);
  }
};
var XRevRangeCommand = class extends Command {
  constructor([key, end, start, count], opts) {
    const command = ["XREVRANGE", key, end, start];
    if (typeof count === "number") {
      command.push("COUNT", count);
    }
    super(command, {
      deserialize: (result) => deserialize7(result),
      ...opts
    });
  }
};
function deserialize7(result) {
  const obj = {};
  for (const e of result) {
    for (let i = 0; i < e.length; i += 2) {
      const streamId = e[i];
      const entries = e[i + 1];
      if (!Object.prototype.hasOwnProperty.call(obj, streamId)) {
        setOwnProperty(obj, streamId, {});
      }
      for (let j = 0; j < entries.length; j += 2) {
        const field = entries[j];
        const value = entries[j + 1];
        try {
          setOwnProperty(obj[streamId], field, parseJSON(value));
        } catch {
          setOwnProperty(obj[streamId], field, value);
        }
      }
    }
  }
  return obj;
}
var XTrimCommand = class extends Command {
  constructor([key, options], opts) {
    const { limit, strategy, threshold, exactness = "~" } = options;
    super(
      [
        "XTRIM",
        key,
        strategy,
        exactness,
        threshold,
        ...limit === void 0 ? [] : ["LIMIT", limit]
      ],
      opts
    );
  }
};
var ZAddCommand = class extends Command {
  constructor([key, arg1, ...arg2], opts) {
    const command = ["zadd", key];
    if ("nx" in arg1 && arg1.nx) {
      command.push("nx");
    } else if ("xx" in arg1 && arg1.xx) {
      command.push("xx");
    }
    if ("ch" in arg1 && arg1.ch) {
      command.push("ch");
    }
    if ("incr" in arg1 && arg1.incr) {
      command.push("incr");
    }
    if ("lt" in arg1 && arg1.lt) {
      command.push("lt");
    } else if ("gt" in arg1 && arg1.gt) {
      command.push("gt");
    }
    if ("score" in arg1 && "member" in arg1) {
      command.push(arg1.score, arg1.member);
    }
    command.push(...arg2.flatMap(({ score, member }) => [score, member]));
    super(command, opts);
  }
};
var ZCardCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zcard", ...cmd], opts);
  }
};
var ZCountCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zcount", ...cmd], opts);
  }
};
var ZIncrByCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zincrby", ...cmd], opts);
  }
};
var ZInterStoreCommand = class extends Command {
  constructor([destination, numKeys, keyOrKeys, opts], cmdOpts) {
    const command = ["zinterstore", destination, numKeys];
    if (Array.isArray(keyOrKeys)) {
      command.push(...keyOrKeys);
    } else {
      command.push(keyOrKeys);
    }
    if (opts) {
      if ("weights" in opts && opts.weights) {
        command.push("weights", ...opts.weights);
      } else if ("weight" in opts && typeof opts.weight === "number") {
        command.push("weights", opts.weight);
      }
      if ("aggregate" in opts) {
        command.push("aggregate", opts.aggregate);
      }
    }
    super(command, cmdOpts);
  }
};
var ZLexCountCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zlexcount", ...cmd], opts);
  }
};
var ZPopMaxCommand = class extends Command {
  constructor([key, count], opts) {
    const command = ["zpopmax", key];
    if (typeof count === "number") {
      command.push(count);
    }
    super(command, opts);
  }
};
var ZPopMinCommand = class extends Command {
  constructor([key, count], opts) {
    const command = ["zpopmin", key];
    if (typeof count === "number") {
      command.push(count);
    }
    super(command, opts);
  }
};
var ZRangeCommand = class extends Command {
  constructor([key, min, max, opts], cmdOpts) {
    const command = ["zrange", key, min, max];
    if (opts?.byScore) {
      command.push("byscore");
    }
    if (opts?.byLex) {
      command.push("bylex");
    }
    if (opts?.rev) {
      command.push("rev");
    }
    if (opts?.count !== void 0 && opts.offset !== void 0) {
      command.push("limit", opts.offset, opts.count);
    }
    if (opts?.withScores) {
      command.push("withscores");
    }
    super(command, cmdOpts);
  }
};
var ZRankCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zrank", ...cmd], opts);
  }
};
var ZRemCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zrem", ...cmd], opts);
  }
};
var ZRemRangeByLexCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zremrangebylex", ...cmd], opts);
  }
};
var ZRemRangeByRankCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zremrangebyrank", ...cmd], opts);
  }
};
var ZRemRangeByScoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zremrangebyscore", ...cmd], opts);
  }
};
var ZRevRankCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zrevrank", ...cmd], opts);
  }
};
var ZScanCommand = class extends Command {
  constructor([key, cursor, opts], cmdOpts) {
    const command = ["zscan", key, cursor];
    if (typeof opts?.match === "string") {
      command.push("match", opts.match);
    }
    if (typeof opts?.count === "number") {
      command.push("count", opts.count);
    }
    super(command, {
      deserialize: deserializeScanResponse,
      ...cmdOpts
    });
  }
};
var ZScoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zscore", ...cmd], opts);
  }
};
var ZUnionCommand = class extends Command {
  constructor([numKeys, keyOrKeys, opts], cmdOpts) {
    const command = ["zunion", numKeys];
    if (Array.isArray(keyOrKeys)) {
      command.push(...keyOrKeys);
    } else {
      command.push(keyOrKeys);
    }
    if (opts) {
      if ("weights" in opts && opts.weights) {
        command.push("weights", ...opts.weights);
      } else if ("weight" in opts && typeof opts.weight === "number") {
        command.push("weights", opts.weight);
      }
      if ("aggregate" in opts) {
        command.push("aggregate", opts.aggregate);
      }
      if (opts.withScores) {
        command.push("withscores");
      }
    }
    super(command, cmdOpts);
  }
};
var ZUnionStoreCommand = class extends Command {
  constructor([destination, numKeys, keyOrKeys, opts], cmdOpts) {
    const command = ["zunionstore", destination, numKeys];
    if (Array.isArray(keyOrKeys)) {
      command.push(...keyOrKeys);
    } else {
      command.push(keyOrKeys);
    }
    if (opts) {
      if ("weights" in opts && opts.weights) {
        command.push("weights", ...opts.weights);
      } else if ("weight" in opts && typeof opts.weight === "number") {
        command.push("weights", opts.weight);
      }
      if ("aggregate" in opts) {
        command.push("aggregate", opts.aggregate);
      }
    }
    super(command, cmdOpts);
  }
};
var ZDiffStoreCommand = class extends Command {
  constructor(cmd, opts) {
    super(["zdiffstore", ...cmd], opts);
  }
};
var ZMScoreCommand = class extends Command {
  constructor(cmd, opts) {
    const [key, members] = cmd;
    super(["zmscore", key, ...members], opts);
  }
};
var Pipeline = class {
  client;
  commands;
  commandOptions;
  multiExec;
  constructor(opts) {
    this.client = opts.client;
    this.commands = [];
    this.commandOptions = opts.commandOptions;
    this.multiExec = opts.multiExec ?? false;
    if (this.commandOptions?.latencyLogging) {
      const originalExec = this.exec.bind(this);
      this.exec = async (options) => {
        const start = performance.now();
        const result = await (options ? originalExec(options) : originalExec());
        const end = performance.now();
        const loggerResult = (end - start).toFixed(2);
        console.log(
          `Latency for \x1B[38;2;19;185;39m${this.multiExec ? ["MULTI-EXEC"] : ["PIPELINE"].toString().toUpperCase()}\x1B[0m: \x1B[38;2;0;255;255m${loggerResult} ms\x1B[0m`
        );
        return result;
      };
    }
  }
  exec = async (options) => {
    if (this.commands.length === 0) {
      throw new Error("Pipeline is empty");
    }
    const path3 = this.multiExec ? ["multi-exec"] : ["pipeline"];
    const res = await this.client.request({
      path: path3,
      body: Object.values(this.commands).map((c) => c.command)
    });
    return options?.keepErrors ? res.map(({ error, result }, i) => {
      return {
        error,
        result: this.commands[i].deserialize(result)
      };
    }) : res.map(({ error, result }, i) => {
      if (error) {
        throw new UpstashError(
          `Command ${i + 1} [ ${this.commands[i].command[0]} ] failed: ${error}`
        );
      }
      return this.commands[i].deserialize(result);
    });
  };
  /**
   * Returns the length of pipeline before the execution
   */
  length() {
    return this.commands.length;
  }
  /**
   * Pushes a command into the pipeline and returns a chainable instance of the
   * pipeline
   */
  chain(command) {
    this.commands.push(command);
    return this;
  }
  /**
   * @see https://redis.io/commands/append
   * @see node_modules/@upstash/redis/docs/commands/string/append.mdx
   */
  append = (...args) => this.chain(new AppendCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arcount
   * @see node_modules/@upstash/redis/docs/commands/array/arcount.mdx
   */
  arcount = (...args) => this.chain(new ArCountCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/ardel
   * @see node_modules/@upstash/redis/docs/commands/array/ardel.mdx
   */
  ardel = (...args) => this.chain(new ArDelCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/ardelrange
   * @see node_modules/@upstash/redis/docs/commands/array/ardelrange.mdx
   */
  ardelrange = (...args) => this.chain(new ArDelRangeCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arget
   * @see node_modules/@upstash/redis/docs/commands/array/arget.mdx
   */
  arget = (...args) => this.chain(new ArGetCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/argetrange
   * @see node_modules/@upstash/redis/docs/commands/array/argetrange.mdx
   */
  argetrange = (...args) => this.chain(new ArGetRangeCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/argrep
   * @see node_modules/@upstash/redis/docs/commands/array/argrep.mdx
   */
  argrep = (key, start, end, opts) => this.chain(new ArGrepCommand([key, start, end, opts], this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arinfo
   * @see node_modules/@upstash/redis/docs/commands/array/arinfo.mdx
   */
  arinfo = (...args) => this.chain(new ArInfoCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arinsert
   * @see node_modules/@upstash/redis/docs/commands/array/arinsert.mdx
   */
  arinsert = (key, ...values) => this.chain(new ArInsertCommand([key, ...values], this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arlastitems
   * @see node_modules/@upstash/redis/docs/commands/array/arlastitems.mdx
   */
  arlastitems = (...args) => this.chain(new ArLastItemsCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arlen
   * @see node_modules/@upstash/redis/docs/commands/array/arlen.mdx
   */
  arlen = (...args) => this.chain(new ArLenCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/armget
   * @see node_modules/@upstash/redis/docs/commands/array/armget.mdx
   */
  armget = (...args) => this.chain(new ArMGetCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/armset
   * @see node_modules/@upstash/redis/docs/commands/array/armset.mdx
   */
  armset = (key, values) => this.chain(new ArMSetCommand([key, values], this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arnext
   * @see node_modules/@upstash/redis/docs/commands/array/arnext.mdx
   */
  arnext = (...args) => this.chain(new ArNextCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arop
   * @see node_modules/@upstash/redis/docs/commands/array/arop.mdx
   */
  arop = (key, start, end, operation) => this.chain(new ArOpCommand([key, start, end, operation], this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arring
   * @see node_modules/@upstash/redis/docs/commands/array/arring.mdx
   */
  arring = (key, size, ...values) => this.chain(new ArRingCommand([key, size, ...values], this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arscan
   * @see node_modules/@upstash/redis/docs/commands/array/arscan.mdx
   */
  arscan = (...args) => this.chain(new ArScanCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arseek
   * @see node_modules/@upstash/redis/docs/commands/array/arseek.mdx
   */
  arseek = (...args) => this.chain(new ArSeekCommand(args, this.commandOptions));
  /**
   * @see https://upstash.com/docs/redis/commands/array/arset
   * @see node_modules/@upstash/redis/docs/commands/array/arset.mdx
   */
  arset = (key, index, ...values) => this.chain(new ArSetCommand([key, index, ...values], this.commandOptions));
  /**
   * @see https://redis.io/commands/bitcount
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitcount.mdx
   */
  bitcount = (...args) => this.chain(new BitCountCommand(args, this.commandOptions));
  /**
   * Returns an instance that can be used to execute `BITFIELD` commands on one key.
   *
   * @example
   * ```typescript
   * redis.set("mykey", 0);
   * const result = await redis.pipeline()
   *   .bitfield("mykey")
   *   .set("u4", 0, 16)
   *   .incr("u4", "#1", 1)
   *   .exec();
   * console.log(result); // [[0, 1]]
   * ```
   *
   * @see https://redis.io/commands/bitfield
   */
  bitfield = (...args) => new BitFieldCommand(args, this.client, this.commandOptions, this.chain.bind(this));
  /**
   * @see https://redis.io/commands/bitop
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitop.mdx
   */
  bitop = (op, destinationKey, sourceKey, ...sourceKeys) => this.chain(
    new BitOpCommand([op, destinationKey, sourceKey, ...sourceKeys], this.commandOptions)
  );
  /**
   * @see https://redis.io/commands/bitpos
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitpos.mdx
   */
  bitpos = (...args) => this.chain(new BitPosCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/client-setinfo
   * @see node_modules/@upstash/redis/docs/commands/connection/client_setinfo.mdx
   */
  clientSetinfo = (...args) => this.chain(new ClientSetInfoCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/copy
   */
  copy = (...args) => this.chain(new CopyCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zdiffstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zdiffstore.mdx
   */
  zdiffstore = (...args) => this.chain(new ZDiffStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/dbsize
   * @see node_modules/@upstash/redis/docs/commands/server/dbsize.mdx
   */
  dbsize = () => this.chain(new DBSizeCommand(this.commandOptions));
  /**
   * @see https://redis.io/commands/decr
   * @see node_modules/@upstash/redis/docs/commands/string/decr.mdx
   */
  decr = (...args) => this.chain(new DecrCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/decrby
   * @see node_modules/@upstash/redis/docs/commands/string/decrby.mdx
   */
  decrby = (...args) => this.chain(new DecrByCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/del
   * @see node_modules/@upstash/redis/docs/commands/generic/del.mdx
   */
  del = (...args) => this.chain(new DelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/echo
   * @see node_modules/@upstash/redis/docs/commands/auth/echo.mdx
   */
  echo = (...args) => this.chain(new EchoCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/eval_ro
   * @see node_modules/@upstash/redis/docs/commands/scripts/eval_ro.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalRo = (...args) => this.chain(new EvalROCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/eval
   * @see node_modules/@upstash/redis/docs/commands/scripts/eval.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  eval = (...args) => this.chain(new EvalCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/evalsha_ro
   * @see node_modules/@upstash/redis/docs/commands/scripts/evalsha_ro.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalshaRo = (...args) => this.chain(new EvalshaROCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/evalsha
   * @see node_modules/@upstash/redis/docs/commands/scripts/evalsha.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalsha = (...args) => this.chain(new EvalshaCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/exists
   * @see node_modules/@upstash/redis/docs/commands/generic/exists.mdx
   */
  exists = (...args) => this.chain(new ExistsCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/expire
   * @see node_modules/@upstash/redis/docs/commands/generic/expire.mdx
   */
  expire = (...args) => this.chain(new ExpireCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/expireat
   * @see node_modules/@upstash/redis/docs/commands/generic/expireat.mdx
   */
  expireat = (...args) => this.chain(new ExpireAtCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/flushall
   * @see node_modules/@upstash/redis/docs/commands/server/flushall.mdx
   */
  flushall = (args) => this.chain(new FlushAllCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/flushdb
   * @see node_modules/@upstash/redis/docs/commands/server/flushdb.mdx
   */
  flushdb = (...args) => this.chain(new FlushDBCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geoadd
   */
  geoadd = (...args) => this.chain(new GeoAddCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geodist
   */
  geodist = (...args) => this.chain(new GeoDistCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geopos
   */
  geopos = (...args) => this.chain(new GeoPosCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geohash
   */
  geohash = (...args) => this.chain(new GeoHashCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geosearch
   */
  geosearch = (...args) => this.chain(new GeoSearchCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/geosearchstore
   */
  geosearchstore = (...args) => this.chain(new GeoSearchStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/get
   * @see node_modules/@upstash/redis/docs/commands/string/get.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  get = (...args) => this.chain(new GetCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/getbit
   * @see node_modules/@upstash/redis/docs/commands/bitmap/getbit.mdx
   */
  getbit = (...args) => this.chain(new GetBitCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/getdel
   * @see node_modules/@upstash/redis/docs/commands/string/getdel.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getdel = (...args) => this.chain(new GetDelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/getex
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getex = (...args) => this.chain(new GetExCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/getrange
   * @see node_modules/@upstash/redis/docs/commands/string/getrange.mdx
   */
  getrange = (...args) => this.chain(new GetRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/getset
   * @see node_modules/@upstash/redis/docs/commands/string/getset.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getset = (key, value) => this.chain(new GetSetCommand([key, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/hdel
   * @see node_modules/@upstash/redis/docs/commands/hash/hdel.mdx
   */
  hdel = (...args) => this.chain(new HDelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hexists
   * @see node_modules/@upstash/redis/docs/commands/hash/hexists.mdx
   */
  hexists = (...args) => this.chain(new HExistsCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hexpire
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpire.mdx
   */
  hexpire = (...args) => this.chain(new HExpireCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hexpireat
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpireat.mdx
   */
  hexpireat = (...args) => this.chain(new HExpireAtCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hexpiretime
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpiretime.mdx
   */
  hexpiretime = (...args) => this.chain(new HExpireTimeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/httl
   * @see node_modules/@upstash/redis/docs/commands/hash/httl.mdx
   */
  httl = (...args) => this.chain(new HTtlCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hpexpire
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpire.mdx
   */
  hpexpire = (...args) => this.chain(new HPExpireCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hpexpireat
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpireat.mdx
   */
  hpexpireat = (...args) => this.chain(new HPExpireAtCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hpexpiretime
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpiretime.mdx
   */
  hpexpiretime = (...args) => this.chain(new HPExpireTimeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hpttl
   * @see node_modules/@upstash/redis/docs/commands/hash/hpttl.mdx
   */
  hpttl = (...args) => this.chain(new HPTtlCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hpersist
   * @see node_modules/@upstash/redis/docs/commands/hash/hpersist.mdx
   */
  hpersist = (...args) => this.chain(new HPersistCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hget
   * @see node_modules/@upstash/redis/docs/commands/hash/hget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  hget = (...args) => this.chain(new HGetCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hgetall
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetall.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetall returns a flat array instead, such as
   * ["text", "123", "version", "1"], and [] for a missing key.
   */
  hgetall = (...args) => this.chain(new HGetAllCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hgetdel
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetdel.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetdel returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hgetdel = (...args) => this.chain(new HGetDelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hgetex
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetex.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetex returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hgetex = (...args) => this.chain(new HGetExCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hincrby
   * @see node_modules/@upstash/redis/docs/commands/hash/hincrby.mdx
   */
  hincrby = (...args) => this.chain(new HIncrByCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hincrbyfloat
   * @see node_modules/@upstash/redis/docs/commands/hash/hincrbyfloat.mdx
   */
  hincrbyfloat = (...args) => this.chain(new HIncrByFloatCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hkeys
   * @see node_modules/@upstash/redis/docs/commands/hash/hkeys.mdx
   */
  hkeys = (...args) => this.chain(new HKeysCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hlen
   * @see node_modules/@upstash/redis/docs/commands/hash/hlen.mdx
   */
  hlen = (...args) => this.chain(new HLenCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hmget
   * @see node_modules/@upstash/redis/docs/commands/hash/hmget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hmget returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hmget = (...args) => this.chain(new HMGetCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hmset
   */
  hmset = (key, kv) => this.chain(new HMSetCommand([key, kv], this.commandOptions));
  /**
   * @see https://redis.io/commands/hrandfield
   * @see node_modules/@upstash/redis/docs/commands/hash/hrandfield.mdx
   */
  hrandfield = (key, count, withValues) => this.chain(new HRandFieldCommand([key, count, withValues], this.commandOptions));
  /**
   * @see https://redis.io/commands/hscan
   * @see node_modules/@upstash/redis/docs/commands/hash/hscan.mdx
   */
  hscan = (...args) => this.chain(new HScanCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hset
   * @see node_modules/@upstash/redis/docs/commands/hash/hset.mdx
   */
  hset = (key, kv) => this.chain(new HSetCommand([key, kv], this.commandOptions));
  /**
   * @see https://redis.io/commands/hsetex
   * @see node_modules/@upstash/redis/docs/commands/hash/hsetex.mdx
   */
  hsetex = (...args) => this.chain(new HSetExCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hsetnx
   * @see node_modules/@upstash/redis/docs/commands/hash/hsetnx.mdx
   */
  hsetnx = (key, field, value) => this.chain(new HSetNXCommand([key, field, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/hstrlen
   * @see node_modules/@upstash/redis/docs/commands/hash/hstrlen.mdx
   */
  hstrlen = (...args) => this.chain(new HStrLenCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/hvals
   * @see node_modules/@upstash/redis/docs/commands/hash/hvals.mdx
   */
  hvals = (...args) => this.chain(new HValsCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/incr
   * @see node_modules/@upstash/redis/docs/commands/string/incr.mdx
   */
  incr = (...args) => this.chain(new IncrCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/incrby
   * @see node_modules/@upstash/redis/docs/commands/string/incrby.mdx
   */
  incrby = (...args) => this.chain(new IncrByCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/incrbyfloat
   * @see node_modules/@upstash/redis/docs/commands/string/incrbyfloat.mdx
   */
  incrbyfloat = (...args) => this.chain(new IncrByFloatCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/keys
   * @see node_modules/@upstash/redis/docs/commands/generic/keys.mdx
   */
  keys = (...args) => this.chain(new KeysCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lindex
   * @see node_modules/@upstash/redis/docs/commands/list/lindex.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lindex = (...args) => this.chain(new LIndexCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/linsert
   * @see node_modules/@upstash/redis/docs/commands/list/linsert.mdx
   */
  linsert = (key, direction, pivot, value) => this.chain(new LInsertCommand([key, direction, pivot, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/llen
   * @see node_modules/@upstash/redis/docs/commands/list/llen.mdx
   */
  llen = (...args) => this.chain(new LLenCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lmove
   * @see node_modules/@upstash/redis/docs/commands/list/lmove.mdx
   */
  lmove = (...args) => this.chain(new LMoveCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lpop
   * @see node_modules/@upstash/redis/docs/commands/list/lpop.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lpop = (...args) => this.chain(new LPopCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lmpop
   */
  lmpop = (...args) => this.chain(new LmPopCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lpos
   * @see node_modules/@upstash/redis/docs/commands/list/lpos.mdx
   */
  lpos = (...args) => this.chain(new LPosCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lpush
   * @see node_modules/@upstash/redis/docs/commands/list/lpush.mdx
   */
  lpush = (key, ...elements) => this.chain(new LPushCommand([key, ...elements], this.commandOptions));
  /**
   * @see https://redis.io/commands/lpushx
   * @see node_modules/@upstash/redis/docs/commands/list/lpushx.mdx
   */
  lpushx = (key, ...elements) => this.chain(new LPushXCommand([key, ...elements], this.commandOptions));
  /**
   * @see https://redis.io/commands/lrange
   * @see node_modules/@upstash/redis/docs/commands/list/lrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lrange = (...args) => this.chain(new LRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/lrem
   * @see node_modules/@upstash/redis/docs/commands/list/lrem.mdx
   */
  lrem = (key, count, value) => this.chain(new LRemCommand([key, count, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/lset
   * @see node_modules/@upstash/redis/docs/commands/list/lset.mdx
   */
  lset = (key, index, value) => this.chain(new LSetCommand([key, index, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/ltrim
   * @see node_modules/@upstash/redis/docs/commands/list/ltrim.mdx
   */
  ltrim = (...args) => this.chain(new LTrimCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/mget
   * @see node_modules/@upstash/redis/docs/commands/string/mget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  mget = (...args) => this.chain(new MGetCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/mset
   * @see node_modules/@upstash/redis/docs/commands/string/mset.mdx
   */
  mset = (kv) => this.chain(new MSetCommand([kv], this.commandOptions));
  /**
   * @see https://redis.io/commands/msetnx
   * @see node_modules/@upstash/redis/docs/commands/string/msetnx.mdx
   */
  msetnx = (kv) => this.chain(new MSetNXCommand([kv], this.commandOptions));
  /**
   * @see https://redis.io/commands/persist
   * @see node_modules/@upstash/redis/docs/commands/generic/persist.mdx
   */
  persist = (...args) => this.chain(new PersistCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/pexpire
   * @see node_modules/@upstash/redis/docs/commands/generic/pexpire.mdx
   */
  pexpire = (...args) => this.chain(new PExpireCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/pexpireat
   * @see node_modules/@upstash/redis/docs/commands/generic/pexpireat.mdx
   */
  pexpireat = (...args) => this.chain(new PExpireAtCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/pfadd
   */
  pfadd = (...args) => this.chain(new PfAddCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/pfcount
   */
  pfcount = (...args) => this.chain(new PfCountCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/pfmerge
   */
  pfmerge = (...args) => this.chain(new PfMergeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/ping
   * @see node_modules/@upstash/redis/docs/commands/auth/ping.mdx
   */
  ping = (args) => this.chain(new PingCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/psetex
   */
  psetex = (key, ttl, value) => this.chain(new PSetEXCommand([key, ttl, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/pttl
   * @see node_modules/@upstash/redis/docs/commands/generic/pttl.mdx
   */
  pttl = (...args) => this.chain(new PTtlCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/publish
   * @see node_modules/@upstash/redis/docs/commands/pubsub/publish.mdx
   */
  publish = (...args) => this.chain(new PublishCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/randomkey
   * @see node_modules/@upstash/redis/docs/commands/generic/randomkey.mdx
   */
  randomkey = () => this.chain(new RandomKeyCommand(this.commandOptions));
  /**
   * @see https://redis.io/commands/rename
   * @see node_modules/@upstash/redis/docs/commands/generic/rename.mdx
   */
  rename = (...args) => this.chain(new RenameCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/renamenx
   * @see node_modules/@upstash/redis/docs/commands/generic/renamenx.mdx
   */
  renamenx = (...args) => this.chain(new RenameNXCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/rpop
   * @see node_modules/@upstash/redis/docs/commands/list/rpop.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  rpop = (...args) => this.chain(new RPopCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/rpush
   * @see node_modules/@upstash/redis/docs/commands/list/rpush.mdx
   */
  rpush = (key, ...elements) => this.chain(new RPushCommand([key, ...elements], this.commandOptions));
  /**
   * @see https://redis.io/commands/rpushx
   * @see node_modules/@upstash/redis/docs/commands/list/rpushx.mdx
   */
  rpushx = (key, ...elements) => this.chain(new RPushXCommand([key, ...elements], this.commandOptions));
  /**
   * @see https://redis.io/commands/sadd
   * @see node_modules/@upstash/redis/docs/commands/set/sadd.mdx
   */
  sadd = (key, member, ...members) => this.chain(new SAddCommand([key, member, ...members], this.commandOptions));
  /**
   * @see https://redis.io/commands/scan
   * @see node_modules/@upstash/redis/docs/commands/generic/scan.mdx
   */
  scan = (...args) => this.chain(new ScanCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/scard
   * @see node_modules/@upstash/redis/docs/commands/set/scard.mdx
   */
  scard = (...args) => this.chain(new SCardCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/script-exists
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_exists.mdx
   */
  scriptExists = (...args) => this.chain(new ScriptExistsCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/script-flush
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_flush.mdx
   */
  scriptFlush = (...args) => this.chain(new ScriptFlushCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/script-load
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_load.mdx
   */
  scriptLoad = (...args) => this.chain(new ScriptLoadCommand(args, this.commandOptions));
  /*)*
   * @see https://redis.io/commands/sdiff
   * @see node_modules/@upstash/redis/docs/commands/set/sdiff.mdx
   */
  sdiff = (...args) => this.chain(new SDiffCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sdiffstore
   * @see node_modules/@upstash/redis/docs/commands/set/sdiffstore.mdx
   */
  sdiffstore = (...args) => this.chain(new SDiffStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/set
   * @see node_modules/@upstash/redis/docs/commands/string/set.mdx
   */
  set = (key, value, opts) => this.chain(new SetCommand([key, value, opts], this.commandOptions));
  /**
   * @see https://redis.io/commands/setbit
   * @see node_modules/@upstash/redis/docs/commands/bitmap/setbit.mdx
   */
  setbit = (...args) => this.chain(new SetBitCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/setex
   */
  setex = (key, ttl, value) => this.chain(new SetExCommand([key, ttl, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/setnx
   */
  setnx = (key, value) => this.chain(new SetNxCommand([key, value], this.commandOptions));
  /**
   * @see https://redis.io/commands/setrange
   * @see node_modules/@upstash/redis/docs/commands/string/setrange.mdx
   */
  setrange = (...args) => this.chain(new SetRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sinter
   * @see node_modules/@upstash/redis/docs/commands/set/sinter.mdx
   */
  sinter = (...args) => this.chain(new SInterCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sintercard
   */
  sintercard = (...args) => this.chain(new SInterCardCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sinterstore
   * @see node_modules/@upstash/redis/docs/commands/set/sinterstore.mdx
   */
  sinterstore = (...args) => this.chain(new SInterStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sismember
   * @see node_modules/@upstash/redis/docs/commands/set/sismember.mdx
   */
  sismember = (key, member) => this.chain(new SIsMemberCommand([key, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/smembers
   * @see node_modules/@upstash/redis/docs/commands/set/smembers.mdx
   */
  smembers = (...args) => this.chain(new SMembersCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/smismember
   * @see node_modules/@upstash/redis/docs/commands/set/smismember.mdx
   */
  smismember = (key, members) => this.chain(new SMIsMemberCommand([key, members], this.commandOptions));
  /**
   * @see https://redis.io/commands/smove
   * @see node_modules/@upstash/redis/docs/commands/set/smove.mdx
   */
  smove = (source, destination, member) => this.chain(new SMoveCommand([source, destination, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/spop
   * @see node_modules/@upstash/redis/docs/commands/set/spop.mdx
   */
  spop = (...args) => this.chain(new SPopCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/srandmember
   * @see node_modules/@upstash/redis/docs/commands/set/srandmember.mdx
   */
  srandmember = (...args) => this.chain(new SRandMemberCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/srem
   * @see node_modules/@upstash/redis/docs/commands/set/srem.mdx
   */
  srem = (key, ...members) => this.chain(new SRemCommand([key, ...members], this.commandOptions));
  /**
   * @see https://redis.io/commands/sscan
   * @see node_modules/@upstash/redis/docs/commands/set/sscan.mdx
   */
  sscan = (...args) => this.chain(new SScanCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/strlen
   * @see node_modules/@upstash/redis/docs/commands/string/strlen.mdx
   */
  strlen = (...args) => this.chain(new StrLenCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sunion
   * @see node_modules/@upstash/redis/docs/commands/set/sunion.mdx
   */
  sunion = (...args) => this.chain(new SUnionCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/sunionstore
   * @see node_modules/@upstash/redis/docs/commands/set/sunionstore.mdx
   */
  sunionstore = (...args) => this.chain(new SUnionStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/time
   */
  time = () => this.chain(new TimeCommand(this.commandOptions));
  /**
   * @see https://redis.io/commands/touch
   * @see node_modules/@upstash/redis/docs/commands/generic/touch.mdx
   */
  touch = (...args) => this.chain(new TouchCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/ttl
   * @see node_modules/@upstash/redis/docs/commands/generic/ttl.mdx
   */
  ttl = (...args) => this.chain(new TtlCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/type
   * @see node_modules/@upstash/redis/docs/commands/generic/type.mdx
   */
  type = (...args) => this.chain(new TypeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/unlink
   * @see node_modules/@upstash/redis/docs/commands/generic/unlink.mdx
   */
  unlink = (...args) => this.chain(new UnlinkCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zadd
   * @see node_modules/@upstash/redis/docs/commands/zset/zadd.mdx
   */
  zadd = (...args) => {
    if ("score" in args[1]) {
      return this.chain(
        new ZAddCommand([args[0], args[1], ...args.slice(2)], this.commandOptions)
      );
    }
    return this.chain(
      new ZAddCommand(
        [args[0], args[1], ...args.slice(2)],
        this.commandOptions
      )
    );
  };
  /**
   * @see https://redis.io/commands/xadd
   * @see node_modules/@upstash/redis/docs/commands/stream/xadd.mdx
   */
  xadd = (...args) => this.chain(new XAddCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xack
   * @see node_modules/@upstash/redis/docs/commands/stream/xack.mdx
   */
  xack = (...args) => this.chain(new XAckCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xackdel
   * @see node_modules/@upstash/redis/docs/commands/stream/xackdel.mdx
   */
  xackdel = (...args) => this.chain(new XAckDelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xdel
   * @see node_modules/@upstash/redis/docs/commands/stream/xdel.mdx
   */
  xdel = (...args) => this.chain(new XDelCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xdelex
   * @see node_modules/@upstash/redis/docs/commands/stream/xdelex.mdx
   */
  xdelex = (...args) => this.chain(new XDelExCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xgroup
   * @see node_modules/@upstash/redis/docs/commands/stream/xgroup.mdx
   */
  xgroup = (...args) => this.chain(new XGroupCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xread
   * @see node_modules/@upstash/redis/docs/commands/stream/xread.mdx
   */
  xread = (...args) => this.chain(new XReadCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xreadgroup
   * @see node_modules/@upstash/redis/docs/commands/stream/xreadgroup.mdx
   */
  xreadgroup = (...args) => this.chain(new XReadGroupCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xinfo
   * @see node_modules/@upstash/redis/docs/commands/stream/xinfo.mdx
   */
  xinfo = (...args) => this.chain(new XInfoCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xlen
   * @see node_modules/@upstash/redis/docs/commands/stream/xlen.mdx
   */
  xlen = (...args) => this.chain(new XLenCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xpending
   * @see node_modules/@upstash/redis/docs/commands/stream/xpending.mdx
   */
  xpending = (...args) => this.chain(new XPendingCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xclaim
   * @see node_modules/@upstash/redis/docs/commands/stream/xclaim.mdx
   */
  xclaim = (...args) => this.chain(new XClaimCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xautoclaim
   * @see node_modules/@upstash/redis/docs/commands/stream/xautoclaim.mdx
   */
  xautoclaim = (...args) => this.chain(new XAutoClaim(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xtrim
   * @see node_modules/@upstash/redis/docs/commands/stream/xtrim.mdx
   */
  xtrim = (...args) => this.chain(new XTrimCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xrange
   * @see node_modules/@upstash/redis/docs/commands/stream/xrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, xrange returns [id, [field, value, ...]] entries instead,
   * such as [["1790341484470-0", ["text", "123"]]], and [] for a missing key.
   */
  xrange = (...args) => this.chain(new XRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/xrevrange
   * @see node_modules/@upstash/redis/docs/commands/stream/xrevrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, xrevrange returns [id, [field, value, ...]] entries instead,
   * such as [["1790341484470-0", ["text", "123"]]], and [] for a missing key.
   */
  xrevrange = (...args) => this.chain(new XRevRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zcard
   * @see node_modules/@upstash/redis/docs/commands/zset/zcard.mdx
   */
  zcard = (...args) => this.chain(new ZCardCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zcount
   * @see node_modules/@upstash/redis/docs/commands/zset/zcount.mdx
   */
  zcount = (...args) => this.chain(new ZCountCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zincrby
   * @see node_modules/@upstash/redis/docs/commands/zset/zincrby.mdx
   */
  zincrby = (key, increment, member) => this.chain(new ZIncrByCommand([key, increment, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/zinterstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zinterstore.mdx
   */
  zinterstore = (...args) => this.chain(new ZInterStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zlexcount
   * @see node_modules/@upstash/redis/docs/commands/zset/zlexcount.mdx
   */
  zlexcount = (...args) => this.chain(new ZLexCountCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zmscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zmscore.mdx
   */
  zmscore = (...args) => this.chain(new ZMScoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zpopmax
   * @see node_modules/@upstash/redis/docs/commands/zset/zpopmax.mdx
   */
  zpopmax = (...args) => this.chain(new ZPopMaxCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zpopmin
   * @see node_modules/@upstash/redis/docs/commands/zset/zpopmin.mdx
   */
  zpopmin = (...args) => this.chain(new ZPopMinCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zrange
   * @see node_modules/@upstash/redis/docs/commands/zset/zrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  zrange = (...args) => this.chain(new ZRangeCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zrank.mdx
   */
  zrank = (key, member) => this.chain(new ZRankCommand([key, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/zrem
   * @see node_modules/@upstash/redis/docs/commands/zset/zrem.mdx
   */
  zrem = (key, ...members) => this.chain(new ZRemCommand([key, ...members], this.commandOptions));
  /**
   * @see https://redis.io/commands/zremrangebylex
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebylex.mdx
   */
  zremrangebylex = (...args) => this.chain(new ZRemRangeByLexCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zremrangebyrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebyrank.mdx
   */
  zremrangebyrank = (...args) => this.chain(new ZRemRangeByRankCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zremrangebyscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebyscore.mdx
   */
  zremrangebyscore = (...args) => this.chain(new ZRemRangeByScoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zrevrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zrevrank.mdx
   */
  zrevrank = (key, member) => this.chain(new ZRevRankCommand([key, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/zscan
   * @see node_modules/@upstash/redis/docs/commands/zset/zscan.mdx
   */
  zscan = (...args) => this.chain(new ZScanCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zscore.mdx
   */
  zscore = (key, member) => this.chain(new ZScoreCommand([key, member], this.commandOptions));
  /**
   * @see https://redis.io/commands/zunionstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zunionstore.mdx
   */
  zunionstore = (...args) => this.chain(new ZUnionStoreCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/zunion
   */
  zunion = (...args) => this.chain(new ZUnionCommand(args, this.commandOptions));
  /**
   * @see https://redis.io/commands/?group=json
   */
  get json() {
    return {
      /**
       * @see https://redis.io/commands/json.arrappend
       * @see node_modules/@upstash/redis/docs/commands/json/arrappend.mdx
       */
      arrappend: (...args) => this.chain(new JsonArrAppendCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.arrindex
       * @see node_modules/@upstash/redis/docs/commands/json/arrindex.mdx
       */
      arrindex: (...args) => this.chain(new JsonArrIndexCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.arrinsert
       * @see node_modules/@upstash/redis/docs/commands/json/arrinsert.mdx
       */
      arrinsert: (...args) => this.chain(new JsonArrInsertCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.arrlen
       * @see node_modules/@upstash/redis/docs/commands/json/arrlen.mdx
       */
      arrlen: (...args) => this.chain(new JsonArrLenCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.arrpop
       * @see node_modules/@upstash/redis/docs/commands/json/arrpop.mdx
       */
      arrpop: (...args) => this.chain(new JsonArrPopCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.arrtrim
       * @see node_modules/@upstash/redis/docs/commands/json/arrtrim.mdx
       */
      arrtrim: (...args) => this.chain(new JsonArrTrimCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.clear
       * @see node_modules/@upstash/redis/docs/commands/json/clear.mdx
       */
      clear: (...args) => this.chain(new JsonClearCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.del
       * @see node_modules/@upstash/redis/docs/commands/json/del.mdx
       */
      del: (...args) => this.chain(new JsonDelCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.forget
       * @see node_modules/@upstash/redis/docs/commands/json/forget.mdx
       */
      forget: (...args) => this.chain(new JsonForgetCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.get
       * @see node_modules/@upstash/redis/docs/commands/json/get.mdx
       */
      get: (...args) => this.chain(new JsonGetCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.merge
       * @see node_modules/@upstash/redis/docs/commands/json/merge.mdx
       */
      merge: (...args) => this.chain(new JsonMergeCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.mget
       * @see node_modules/@upstash/redis/docs/commands/json/mget.mdx
       */
      mget: (...args) => this.chain(new JsonMGetCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.mset
       * @see node_modules/@upstash/redis/docs/commands/json/mset.mdx
       */
      mset: (...args) => this.chain(new JsonMSetCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.numincrby
       * @see node_modules/@upstash/redis/docs/commands/json/numincrby.mdx
       */
      numincrby: (...args) => this.chain(new JsonNumIncrByCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.nummultby
       * @see node_modules/@upstash/redis/docs/commands/json/nummultby.mdx
       */
      nummultby: (...args) => this.chain(new JsonNumMultByCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.objkeys
       * @see node_modules/@upstash/redis/docs/commands/json/objkeys.mdx
       */
      objkeys: (...args) => this.chain(new JsonObjKeysCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.objlen
       * @see node_modules/@upstash/redis/docs/commands/json/objlen.mdx
       */
      objlen: (...args) => this.chain(new JsonObjLenCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.resp
       */
      resp: (...args) => this.chain(new JsonRespCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.set
       * @see node_modules/@upstash/redis/docs/commands/json/set.mdx
       */
      set: (...args) => this.chain(new JsonSetCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.strappend
       * @see node_modules/@upstash/redis/docs/commands/json/strappend.mdx
       */
      strappend: (...args) => this.chain(new JsonStrAppendCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.strlen
       * @see node_modules/@upstash/redis/docs/commands/json/strlen.mdx
       */
      strlen: (...args) => this.chain(new JsonStrLenCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.toggle
       * @see node_modules/@upstash/redis/docs/commands/json/toggle.mdx
       */
      toggle: (...args) => this.chain(new JsonToggleCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/commands/json.type
       * @see node_modules/@upstash/redis/docs/commands/json/type.mdx
       */
      type: (...args) => this.chain(new JsonTypeCommand(args, this.commandOptions))
    };
  }
  get functions() {
    return {
      /**
       * @see https://redis.io/docs/latest/commands/function-load/
       * @see node_modules/@upstash/redis/docs/commands/functions/load.mdx
       */
      load: (...args) => this.chain(new FunctionLoadCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/function-list/
       * @see node_modules/@upstash/redis/docs/commands/functions/list.mdx
       */
      list: (...args) => this.chain(new FunctionListCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/function-delete/
       * @see node_modules/@upstash/redis/docs/commands/functions/delete.mdx
       */
      delete: (...args) => this.chain(new FunctionDeleteCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/function-flush/
       * @see node_modules/@upstash/redis/docs/commands/functions/flush.mdx
       */
      flush: () => this.chain(new FunctionFlushCommand(this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/function-stats/
       * @see node_modules/@upstash/redis/docs/commands/functions/stats.mdx
       */
      stats: () => this.chain(new FunctionStatsCommand(this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/fcall/
       * @see node_modules/@upstash/redis/docs/commands/functions/call.mdx
       */
      call: (...args) => this.chain(new FCallCommand(args, this.commandOptions)),
      /**
       * @see https://redis.io/docs/latest/commands/fcall_ro/
       * @see node_modules/@upstash/redis/docs/commands/functions/call_ro.mdx
       */
      callRo: (...args) => this.chain(new FCallRoCommand(args, this.commandOptions))
    };
  }
};
var MAX_PIPELINE_SIZE = 1e3;
var READ_COMMANDS = /* @__PURE__ */ new Set([
  // Array
  "arcount",
  "arget",
  "argetrange",
  "argrep",
  "arinfo",
  "arlastitems",
  "arlen",
  "armget",
  "arnext",
  "arop",
  "arscan",
  // String
  "get",
  "getrange",
  "mget",
  "strlen",
  // Bit
  "bitcount",
  "bitpos",
  "getbit",
  // Hash
  "hexists",
  "hget",
  "hgetall",
  "hkeys",
  "hlen",
  "hmget",
  "hrandfield",
  "hscan",
  "hstrlen",
  "httl",
  "hvals",
  "hexpiretime",
  "hpexpiretime",
  "hpttl",
  // List
  "lindex",
  "llen",
  "lpos",
  "lrange",
  // Set
  "scard",
  "sdiff",
  "sinter",
  "sintercard",
  "sismember",
  "smembers",
  "smismember",
  "srandmember",
  "sscan",
  "sunion",
  // Sorted set
  "zcard",
  "zcount",
  "zlexcount",
  "zmscore",
  "zrange",
  "zrank",
  "zrevrank",
  "zscan",
  "zscore",
  "zunion",
  // Key metadata
  "exists",
  "type",
  "ttl",
  "pttl",
  "randomkey",
  "touch",
  // HyperLogLog
  "pfcount",
  // Stream
  "xinfo",
  "xlen",
  "xpending",
  "xrange",
  "xread",
  "xrevrange",
  // Geo
  "geodist",
  "geohash",
  "geopos",
  "geosearch",
  // Script / eval
  "scriptExists",
  "evalRo",
  "evalshaRo",
  // Utility
  "dbsize",
  "echo",
  "ping",
  "time",
  "scan",
  "keys",
  // JSON namespace
  "arrindex",
  "arrlen",
  "objkeys",
  "objlen",
  "resp",
  // Functions namespace
  "list",
  "stats",
  "callRo"
]);
var EXCLUDE_COMMANDS = /* @__PURE__ */ new Set([
  "scan",
  "keys",
  "flushdb",
  "flushall",
  "dbsize",
  "hscan",
  "hgetall",
  "hkeys",
  "lrange",
  "sscan",
  "smembers",
  "xrange",
  "xrevrange",
  "zscan",
  "zrange",
  "exec"
]);
function createAutoPipelineProxy(_redis, namespace = "root") {
  const redis = _redis;
  if (!redis.autoPipelineExecutor) {
    redis.autoPipelineExecutor = new AutoPipelineExecutor(redis);
  }
  return new Proxy(redis, {
    get: (redis2, command) => {
      if (command === "pipelineCounter") {
        return redis2.autoPipelineExecutor.pipelineCounter;
      }
      if (namespace === "root" && command === "json") {
        return createAutoPipelineProxy(redis2, "json");
      }
      if (namespace === "root" && command === "functions") {
        return createAutoPipelineProxy(redis2, "functions");
      }
      if (namespace === "root") {
        const commandInRedisButNotPipeline = command in redis2 && !(command in redis2.autoPipelineExecutor.pipeline);
        const isCommandExcluded = EXCLUDE_COMMANDS.has(command);
        if (commandInRedisButNotPipeline || isCommandExcluded) {
          return redis2[command];
        }
      }
      const pipeline = redis2.autoPipelineExecutor.pipeline;
      const targetFunction = namespace === "json" ? pipeline.json[command] : namespace === "functions" ? pipeline.functions[command] : pipeline[command];
      const isFunction = typeof targetFunction === "function";
      if (isFunction) {
        return (...args) => {
          const commandMode = READ_COMMANDS.has(command) ? "read" : "write";
          return redis2.autoPipelineExecutor.withAutoPipeline(commandMode, (pipeline2) => {
            const targetFunction2 = namespace === "json" ? pipeline2.json[command] : namespace === "functions" ? pipeline2.functions[command] : pipeline2[command];
            targetFunction2(...args);
          });
        };
      }
      return targetFunction;
    }
  });
}
var AutoPipelineExecutor = class {
  pipelinePromises = /* @__PURE__ */ new WeakMap();
  activeReadPipeline = null;
  activeWritePipeline = null;
  readIndex = 0;
  writeIndex = 0;
  redis;
  pipeline;
  // only to make sure that proxy can work
  pipelineCounter = 0;
  // to keep track of how many times a pipeline was executed
  constructor(redis) {
    this.redis = redis;
    this.pipeline = redis.pipeline();
  }
  async withAutoPipeline(commandMode, executeWithPipeline) {
    const isRead = commandMode === "read";
    const activePipeline = isRead ? this.activeReadPipeline : this.activeWritePipeline;
    const pipeline = activePipeline ?? this.redis.pipeline();
    executeWithPipeline(pipeline);
    if (!activePipeline) {
      if (isRead) {
        this.activeReadPipeline = pipeline;
        this.readIndex = 0;
      } else {
        this.activeWritePipeline = pipeline;
        this.writeIndex = 0;
      }
    }
    const index = isRead ? this.readIndex++ : this.writeIndex++;
    if (isRead && this.readIndex >= MAX_PIPELINE_SIZE) {
      this.activeReadPipeline = null;
    } else if (!isRead && this.writeIndex >= MAX_PIPELINE_SIZE) {
      this.activeWritePipeline = null;
    }
    const pipelineDone = this.deferExecution().then(() => {
      if (!this.pipelinePromises.has(pipeline)) {
        const pipelinePromise = pipeline.exec({ keepErrors: true });
        this.pipelineCounter += 1;
        this.pipelinePromises.set(pipeline, pipelinePromise);
        if (this.activeReadPipeline === pipeline) {
          this.activeReadPipeline = null;
        }
        if (this.activeWritePipeline === pipeline) {
          this.activeWritePipeline = null;
        }
      }
      return this.pipelinePromises.get(pipeline);
    });
    const results = await pipelineDone;
    const commandResult = results[index];
    if (commandResult.error) {
      throw new UpstashError(`Command failed: ${commandResult.error}`);
    }
    return commandResult.result;
  }
  async deferExecution() {
    await Promise.resolve();
    await Promise.resolve();
  }
};
var PSubscribeCommand = class extends Command {
  constructor(cmd, opts) {
    const sseHeaders = {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    };
    super([], {
      ...opts,
      headers: sseHeaders,
      path: ["psubscribe", ...cmd],
      streamOptions: {
        isStreaming: true,
        onMessage: opts?.streamOptions?.onMessage,
        signal: opts?.streamOptions?.signal
      }
    });
  }
};
var Subscriber = class extends EventTarget {
  subscriptions;
  client;
  listeners;
  opts;
  constructor(client, channels, isPattern = false, opts) {
    super();
    this.client = client;
    this.subscriptions = /* @__PURE__ */ new Map();
    this.listeners = /* @__PURE__ */ new Map();
    this.opts = opts;
    for (const channel of channels) {
      if (isPattern) {
        this.subscribeToPattern(channel);
      } else {
        this.subscribeToChannel(channel);
      }
    }
  }
  subscribeToChannel(channel) {
    const controller = new AbortController();
    const command = new SubscribeCommand([channel], {
      streamOptions: {
        signal: controller.signal,
        onMessage: (data) => this.handleMessage(data, false)
      }
    });
    command.exec(this.client).catch((error) => {
      if (error.name !== "AbortError") {
        this.dispatchToListeners("error", error);
      }
    });
    this.subscriptions.set(channel, {
      command,
      controller,
      isPattern: false
    });
  }
  subscribeToPattern(pattern) {
    const controller = new AbortController();
    const command = new PSubscribeCommand([pattern], {
      streamOptions: {
        signal: controller.signal,
        onMessage: (data) => this.handleMessage(data, true)
      }
    });
    command.exec(this.client).catch((error) => {
      if (error.name !== "AbortError") {
        this.dispatchToListeners("error", error);
      }
    });
    this.subscriptions.set(pattern, {
      command,
      controller,
      isPattern: true
    });
  }
  handleMessage(data, isPattern) {
    const messageData = data.replace(/^data:\s*/, "");
    const firstCommaIndex = messageData.indexOf(",");
    const secondCommaIndex = messageData.indexOf(",", firstCommaIndex + 1);
    const thirdCommaIndex = isPattern ? messageData.indexOf(",", secondCommaIndex + 1) : -1;
    if (firstCommaIndex !== -1 && secondCommaIndex !== -1) {
      const type = messageData.slice(0, firstCommaIndex);
      if (isPattern && type === "pmessage" && thirdCommaIndex !== -1) {
        const pattern = messageData.slice(firstCommaIndex + 1, secondCommaIndex);
        const channel = messageData.slice(secondCommaIndex + 1, thirdCommaIndex);
        const messageStr = messageData.slice(thirdCommaIndex + 1);
        try {
          const message = this.opts?.automaticDeserialization === false ? messageStr : parseWithTryCatch(messageStr);
          this.dispatchToListeners("pmessage", { pattern, channel, message });
          this.dispatchToListeners(`pmessage:${pattern}`, { pattern, channel, message });
        } catch (error) {
          this.dispatchToListeners("error", new Error(`Failed to parse message: ${error}`));
        }
      } else {
        const channel = messageData.slice(firstCommaIndex + 1, secondCommaIndex);
        const messageStr = messageData.slice(secondCommaIndex + 1);
        try {
          if (type === "subscribe" || type === "psubscribe" || type === "unsubscribe" || type === "punsubscribe") {
            const count = Number.parseInt(messageStr);
            this.dispatchToListeners(type, count);
          } else {
            const message = this.opts?.automaticDeserialization === false ? messageStr : parseWithTryCatch(messageStr);
            this.dispatchToListeners(type, { channel, message });
            this.dispatchToListeners(`${type}:${channel}`, { channel, message });
          }
        } catch (error) {
          this.dispatchToListeners("error", new Error(`Failed to parse message: ${error}`));
        }
      }
    }
  }
  dispatchToListeners(type, data) {
    const listeners = this.listeners.get(type);
    if (listeners) {
      for (const listener of listeners) {
        listener(data);
      }
    }
  }
  on(type, listener) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, /* @__PURE__ */ new Set());
    }
    this.listeners.get(type)?.add(listener);
  }
  removeAllListeners() {
    this.listeners.clear();
  }
  async unsubscribe(channels) {
    if (channels) {
      for (const channel of channels) {
        const subscription = this.subscriptions.get(channel);
        if (subscription) {
          try {
            subscription.controller.abort();
          } catch {
          }
          this.subscriptions.delete(channel);
        }
      }
    } else {
      for (const subscription of this.subscriptions.values()) {
        try {
          subscription.controller.abort();
        } catch {
        }
      }
      this.subscriptions.clear();
      this.removeAllListeners();
    }
  }
  getSubscribedChannels() {
    return [...this.subscriptions.keys()];
  }
};
var SubscribeCommand = class extends Command {
  constructor(cmd, opts) {
    const sseHeaders = {
      Accept: "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    };
    super([], {
      ...opts,
      headers: sseHeaders,
      path: ["subscribe", ...cmd],
      streamOptions: {
        isStreaming: true,
        onMessage: opts?.streamOptions?.onMessage,
        signal: opts?.streamOptions?.signal
      }
    });
  }
};
var parseWithTryCatch = (str) => {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
};
var Script = class {
  script;
  /**
   * @deprecated This property is initialized to an empty string and will be set in the init method
   * asynchronously. Do not use this property immidiately after the constructor.
   *
   * This property is only exposed for backwards compatibility and will be removed in the
   * future major release.
   */
  sha1;
  initPromise;
  redis;
  constructor(redis, script) {
    this.redis = redis;
    this.script = script;
    this.sha1 = "";
    void this.init(script);
  }
  /**
   * Initialize the script by computing its SHA-1 hash.
   */
  init(script) {
    if (!this.initPromise) {
      this.initPromise = this.digest(script).then((sha1) => {
        this.sha1 = sha1;
      });
    }
    return this.initPromise;
  }
  /**
   * Send an `EVAL` command to redis.
   */
  async eval(keys, args) {
    await this.init(this.script);
    return await this.redis.eval(this.script, keys, args);
  }
  /**
   * Calculates the sha1 hash of the script and then calls `EVALSHA`.
   */
  async evalsha(keys, args) {
    await this.init(this.script);
    return await this.redis.evalsha(this.sha1, keys, args);
  }
  /**
   * Optimistically try to run `EVALSHA` first.
   * If the script is not loaded in redis, it will fall back and try again with `EVAL`.
   *
   * Following calls will be able to use the cached script
   */
  async exec(keys, args) {
    await this.init(this.script);
    const res = await this.redis.evalsha(this.sha1, keys, args).catch(async (error) => {
      if (error instanceof Error && error.message.toLowerCase().includes("noscript")) {
        return await this.redis.eval(this.script, keys, args);
      }
      throw error;
    });
    return res;
  }
  /**
   * Compute the sha1 hash of the script and return its hex representation.
   */
  async digest(s) {
    const data = new TextEncoder().encode(s);
    const hashBuffer = await subtle.digest("SHA-1", data);
    const hashArray = [...new Uint8Array(hashBuffer)];
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
};
var ScriptRO = class {
  script;
  /**
   * @deprecated This property is initialized to an empty string and will be set in the init method
   * asynchronously. Do not use this property immidiately after the constructor.
   *
   * This property is only exposed for backwards compatibility and will be removed in the
   * future major release.
   */
  sha1;
  initPromise;
  redis;
  constructor(redis, script) {
    this.redis = redis;
    this.sha1 = "";
    this.script = script;
    void this.init(script);
  }
  init(script) {
    if (!this.initPromise) {
      this.initPromise = this.digest(script).then((sha1) => {
        this.sha1 = sha1;
      });
    }
    return this.initPromise;
  }
  /**
   * Send an `EVAL_RO` command to redis.
   */
  async evalRo(keys, args) {
    await this.init(this.script);
    return await this.redis.evalRo(this.script, keys, args);
  }
  /**
   * Calculates the sha1 hash of the script and then calls `EVALSHA_RO`.
   */
  async evalshaRo(keys, args) {
    await this.init(this.script);
    return await this.redis.evalshaRo(this.sha1, keys, args);
  }
  /**
   * Optimistically try to run `EVALSHA_RO` first.
   * If the script is not loaded in redis, it will fall back and try again with `EVAL_RO`.
   *
   * Following calls will be able to use the cached script
   */
  async exec(keys, args) {
    await this.init(this.script);
    const res = await this.redis.evalshaRo(this.sha1, keys, args).catch(async (error) => {
      if (error instanceof Error && error.message.toLowerCase().includes("noscript")) {
        return await this.redis.evalRo(this.script, keys, args);
      }
      throw error;
    });
    return res;
  }
  /**
   * Compute the sha1 hash of the script and return its hex representation.
   */
  async digest(s) {
    const data = new TextEncoder().encode(s);
    const hashBuffer = await subtle.digest("SHA-1", data);
    const hashArray = [...new Uint8Array(hashBuffer)];
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  }
};
var Redis = class {
  client;
  opts;
  enableTelemetry;
  enableAutoPipelining;
  /**
   * Create a new redis client
   *
   * @example
   * ```typescript
   * const redis = new Redis({
   *  url: "<UPSTASH_REDIS_REST_URL>",
   *  token: "<UPSTASH_REDIS_REST_TOKEN>",
   * });
   * ```
   */
  constructor(client, opts) {
    this.client = client;
    this.opts = opts;
    this.enableTelemetry = opts?.enableTelemetry ?? true;
    if (opts?.readYourWrites === false) {
      this.client.readYourWrites = false;
    }
    this.enableAutoPipelining = opts?.enableAutoPipelining ?? true;
  }
  get readYourWritesSyncToken() {
    return this.client.upstashSyncToken;
  }
  set readYourWritesSyncToken(session) {
    this.client.upstashSyncToken = session;
  }
  get json() {
    return {
      /**
       * @see https://redis.io/commands/json.arrappend
       * @see node_modules/@upstash/redis/docs/commands/json/arrappend.mdx
       */
      arrappend: (...args) => new JsonArrAppendCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.arrindex
       * @see node_modules/@upstash/redis/docs/commands/json/arrindex.mdx
       */
      arrindex: (...args) => new JsonArrIndexCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.arrinsert
       * @see node_modules/@upstash/redis/docs/commands/json/arrinsert.mdx
       */
      arrinsert: (...args) => new JsonArrInsertCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.arrlen
       * @see node_modules/@upstash/redis/docs/commands/json/arrlen.mdx
       */
      arrlen: (...args) => new JsonArrLenCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.arrpop
       * @see node_modules/@upstash/redis/docs/commands/json/arrpop.mdx
       */
      arrpop: (...args) => new JsonArrPopCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.arrtrim
       * @see node_modules/@upstash/redis/docs/commands/json/arrtrim.mdx
       */
      arrtrim: (...args) => new JsonArrTrimCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.clear
       * @see node_modules/@upstash/redis/docs/commands/json/clear.mdx
       */
      clear: (...args) => new JsonClearCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.del
       * @see node_modules/@upstash/redis/docs/commands/json/del.mdx
       */
      del: (...args) => new JsonDelCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.forget
       * @see node_modules/@upstash/redis/docs/commands/json/forget.mdx
       */
      forget: (...args) => new JsonForgetCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.get
       * @see node_modules/@upstash/redis/docs/commands/json/get.mdx
       */
      get: (...args) => new JsonGetCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.merge
       * @see node_modules/@upstash/redis/docs/commands/json/merge.mdx
       */
      merge: (...args) => new JsonMergeCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.mget
       * @see node_modules/@upstash/redis/docs/commands/json/mget.mdx
       */
      mget: (...args) => new JsonMGetCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.mset
       * @see node_modules/@upstash/redis/docs/commands/json/mset.mdx
       */
      mset: (...args) => new JsonMSetCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.numincrby
       * @see node_modules/@upstash/redis/docs/commands/json/numincrby.mdx
       */
      numincrby: (...args) => new JsonNumIncrByCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.nummultby
       * @see node_modules/@upstash/redis/docs/commands/json/nummultby.mdx
       */
      nummultby: (...args) => new JsonNumMultByCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.objkeys
       * @see node_modules/@upstash/redis/docs/commands/json/objkeys.mdx
       */
      objkeys: (...args) => new JsonObjKeysCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.objlen
       * @see node_modules/@upstash/redis/docs/commands/json/objlen.mdx
       */
      objlen: (...args) => new JsonObjLenCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.resp
       */
      resp: (...args) => new JsonRespCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.set
       * @see node_modules/@upstash/redis/docs/commands/json/set.mdx
       */
      set: (...args) => new JsonSetCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.strappend
       * @see node_modules/@upstash/redis/docs/commands/json/strappend.mdx
       */
      strappend: (...args) => new JsonStrAppendCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.strlen
       * @see node_modules/@upstash/redis/docs/commands/json/strlen.mdx
       */
      strlen: (...args) => new JsonStrLenCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.toggle
       * @see node_modules/@upstash/redis/docs/commands/json/toggle.mdx
       */
      toggle: (...args) => new JsonToggleCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/commands/json.type
       * @see node_modules/@upstash/redis/docs/commands/json/type.mdx
       */
      type: (...args) => new JsonTypeCommand(args, this.opts).exec(this.client)
    };
  }
  get functions() {
    return {
      /**
       * @see https://redis.io/docs/latest/commands/function-load/
       * @see node_modules/@upstash/redis/docs/commands/functions/load.mdx
       */
      load: (...args) => new FunctionLoadCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/function-list/
       * @see node_modules/@upstash/redis/docs/commands/functions/list.mdx
       */
      list: (...args) => new FunctionListCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/function-delete/
       * @see node_modules/@upstash/redis/docs/commands/functions/delete.mdx
       */
      delete: (...args) => new FunctionDeleteCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/function-flush/
       * @see node_modules/@upstash/redis/docs/commands/functions/flush.mdx
       */
      flush: () => new FunctionFlushCommand(this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/function-stats/
       * @see node_modules/@upstash/redis/docs/commands/functions/stats.mdx
       *
       * Note: `running_script` field is not supported and therefore not included in the type.
       */
      stats: () => new FunctionStatsCommand(this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/fcall/
       * @see node_modules/@upstash/redis/docs/commands/functions/call.mdx
       */
      call: (...args) => new FCallCommand(args, this.opts).exec(this.client),
      /**
       * @see https://redis.io/docs/latest/commands/fcall_ro/
       * @see node_modules/@upstash/redis/docs/commands/functions/call_ro.mdx
       */
      callRo: (...args) => new FCallRoCommand(args, this.opts).exec(this.client)
    };
  }
  /**
   * Wrap a new middleware around the HTTP client.
   */
  use = (middleware) => {
    const makeRequest = this.client.request.bind(this.client);
    this.client.request = (req) => middleware(req, makeRequest);
  };
  /**
   * Technically this is not private, we can hide it from intellisense by doing this
   */
  addTelemetry = (telemetry) => {
    if (!this.enableTelemetry) {
      return;
    }
    try {
      this.client.mergeTelemetry(telemetry);
    } catch {
    }
  };
  /**
   * Creates a new script.
   *
   * Scripts offer the ability to optimistically try to execute a script without having to send the
   * entire script to the server. If the script is loaded on the server, it tries again by sending
   * the entire script. Afterwards, the script is cached on the server.
   *
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   *
   * @param script - The script to create
   * @param opts - Optional options to pass to the script `{ readonly?: boolean }`
   * @returns A new script
   *
   * @example
   * ```ts
   * const redis = new Redis({...})
   *
   * const script = redis.createScript<string>("return ARGV[1];")
   * const arg1 = await script.eval([], ["Hello World"])
   * expect(arg1, "Hello World")
   * ```
   * @example
   * ```ts
   * const redis = new Redis({...})
   *
   * const script = redis.createScript<string>("return ARGV[1];", { readonly: true })
   * const arg1 = await script.evalRo([], ["Hello World"])
   * expect(arg1, "Hello World")
   * ```
   */
  createScript(script, opts) {
    return opts?.readonly ? new ScriptRO(this, script) : new Script(this, script);
  }
  get search() {
    return {
      createIndex: (params) => {
        return createIndex(this.client, params);
      },
      index: (params) => {
        return initIndex(this.client, params);
      },
      alias: {
        list: () => {
          return listAliases(this.client);
        },
        add: ({ indexName, alias }) => {
          return addAlias(this.client, { indexName, alias });
        },
        delete: ({ alias }) => {
          return delAlias(this.client, { alias });
        }
      }
    };
  }
  /**
   * Vector index commands.
   *
   * @example
   * ```typescript
   * const index = await redis.vector.createIndex({ name: "docs", dimension: 3, metric: "COSINE" });
   * await index.add("doc-1", [0.1, 0.2, 0.3]);
   * const hits = await index.query({ vector: [0.1, 0.2, 0.3], topK: 5 });
   * ```
   */
  get vector() {
    return {
      /**
       * Creates a vector index and returns a handle to it.
       */
      createIndex: (params) => {
        return createVectorIndex(this.client, params, this.opts);
      },
      /**
       * Returns a handle to an existing vector index without sending any command.
       */
      index: (name) => {
        return initVectorIndex(this.client, name, this.opts);
      }
    };
  }
  /**
   * Create a new pipeline that allows you to send requests in bulk.
   *
   * @see {@link Pipeline}
   */
  pipeline = () => new Pipeline({
    client: this.client,
    commandOptions: this.opts,
    multiExec: false
  });
  autoPipeline = () => {
    return createAutoPipelineProxy(this);
  };
  /**
   * Create a new transaction to allow executing multiple steps atomically.
   *
   * All the commands in a transaction are serialized and executed sequentially. A request sent by
   * another client will never be served in the middle of the execution of a Redis Transaction. This
   * guarantees that the commands are executed as a single isolated operation.
   *
   * @see {@link Pipeline}
   */
  multi = () => new Pipeline({
    client: this.client,
    commandOptions: this.opts,
    multiExec: true
  });
  /**
   * Returns an instance that can be used to execute `BITFIELD` commands on one key.
   *
   * @example
   * ```typescript
   * redis.set("mykey", 0);
   * const result = await redis.bitfield("mykey")
   *   .set("u4", 0, 16)
   *   .incr("u4", "#1", 1)
   *   .exec();
   * console.log(result); // [0, 1]
   * ```
   *
   * @see https://redis.io/commands/bitfield
   */
  bitfield = (...args) => new BitFieldCommand(args, this.client, this.opts);
  /**
   * @see https://redis.io/commands/append
   * @see node_modules/@upstash/redis/docs/commands/string/append.mdx
   */
  append = (...args) => new AppendCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arcount
   * @see node_modules/@upstash/redis/docs/commands/array/arcount.mdx
   */
  arcount = (...args) => new ArCountCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/ardel
   * @see node_modules/@upstash/redis/docs/commands/array/ardel.mdx
   */
  ardel = (...args) => new ArDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/ardelrange
   * @see node_modules/@upstash/redis/docs/commands/array/ardelrange.mdx
   */
  ardelrange = (...args) => new ArDelRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arget
   * @see node_modules/@upstash/redis/docs/commands/array/arget.mdx
   */
  arget = (...args) => new ArGetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/argetrange
   * @see node_modules/@upstash/redis/docs/commands/array/argetrange.mdx
   */
  argetrange = (...args) => new ArGetRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/argrep
   * @see node_modules/@upstash/redis/docs/commands/array/argrep.mdx
   */
  argrep = (key, start, end, opts) => new ArGrepCommand([key, start, end, opts], this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arinfo
   * @see node_modules/@upstash/redis/docs/commands/array/arinfo.mdx
   */
  arinfo = (...args) => new ArInfoCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arinsert
   * @see node_modules/@upstash/redis/docs/commands/array/arinsert.mdx
   */
  arinsert = (key, ...values) => new ArInsertCommand([key, ...values], this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arlastitems
   * @see node_modules/@upstash/redis/docs/commands/array/arlastitems.mdx
   */
  arlastitems = (...args) => new ArLastItemsCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arlen
   * @see node_modules/@upstash/redis/docs/commands/array/arlen.mdx
   */
  arlen = (...args) => new ArLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/armget
   * @see node_modules/@upstash/redis/docs/commands/array/armget.mdx
   */
  armget = (...args) => new ArMGetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/armset
   * @see node_modules/@upstash/redis/docs/commands/array/armset.mdx
   */
  armset = (key, values) => new ArMSetCommand([key, values], this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arnext
   * @see node_modules/@upstash/redis/docs/commands/array/arnext.mdx
   */
  arnext = (...args) => new ArNextCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arop
   * @see node_modules/@upstash/redis/docs/commands/array/arop.mdx
   */
  arop = (key, start, end, operation) => new ArOpCommand([key, start, end, operation], this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arring
   * @see node_modules/@upstash/redis/docs/commands/array/arring.mdx
   */
  arring = (key, size, ...values) => new ArRingCommand([key, size, ...values], this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arscan
   * @see node_modules/@upstash/redis/docs/commands/array/arscan.mdx
   */
  arscan = (...args) => new ArScanCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arseek
   * @see node_modules/@upstash/redis/docs/commands/array/arseek.mdx
   */
  arseek = (...args) => new ArSeekCommand(args, this.opts).exec(this.client);
  /**
   * @see https://upstash.com/docs/redis/commands/array/arset
   * @see node_modules/@upstash/redis/docs/commands/array/arset.mdx
   */
  arset = (key, index, ...values) => new ArSetCommand([key, index, ...values], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/bitcount
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitcount.mdx
   */
  bitcount = (...args) => new BitCountCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/bitop
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitop.mdx
   */
  bitop = (op, destinationKey, sourceKey, ...sourceKeys) => new BitOpCommand([op, destinationKey, sourceKey, ...sourceKeys], this.opts).exec(
    this.client
  );
  /**
   * @see https://redis.io/commands/bitpos
   * @see node_modules/@upstash/redis/docs/commands/bitmap/bitpos.mdx
   */
  bitpos = (...args) => new BitPosCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/client-setinfo
   * @see node_modules/@upstash/redis/docs/commands/connection/client_setinfo.mdx
   */
  clientSetinfo = (...args) => new ClientSetInfoCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/copy
   */
  copy = (...args) => new CopyCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/dbsize
   * @see node_modules/@upstash/redis/docs/commands/server/dbsize.mdx
   */
  dbsize = () => new DBSizeCommand(this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/decr
   * @see node_modules/@upstash/redis/docs/commands/string/decr.mdx
   */
  decr = (...args) => new DecrCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/decrby
   * @see node_modules/@upstash/redis/docs/commands/string/decrby.mdx
   */
  decrby = (...args) => new DecrByCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/del
   * @see node_modules/@upstash/redis/docs/commands/generic/del.mdx
   */
  del = (...args) => new DelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/echo
   * @see node_modules/@upstash/redis/docs/commands/auth/echo.mdx
   */
  echo = (...args) => new EchoCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/eval_ro
   * @see node_modules/@upstash/redis/docs/commands/scripts/eval_ro.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalRo = (...args) => new EvalROCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/eval
   * @see node_modules/@upstash/redis/docs/commands/scripts/eval.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  eval = (...args) => new EvalCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/evalsha_ro
   * @see node_modules/@upstash/redis/docs/commands/scripts/evalsha_ro.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalshaRo = (...args) => new EvalshaROCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/evalsha
   * @see node_modules/@upstash/redis/docs/commands/scripts/evalsha.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  evalsha = (...args) => new EvalshaCommand(args, this.opts).exec(this.client);
  /**
   * Generic method to execute any Redis command.
   */
  exec = (args) => new ExecCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/exists
   * @see node_modules/@upstash/redis/docs/commands/generic/exists.mdx
   */
  exists = (...args) => new ExistsCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/expire
   * @see node_modules/@upstash/redis/docs/commands/generic/expire.mdx
   */
  expire = (...args) => new ExpireCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/expireat
   * @see node_modules/@upstash/redis/docs/commands/generic/expireat.mdx
   */
  expireat = (...args) => new ExpireAtCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/flushall
   * @see node_modules/@upstash/redis/docs/commands/server/flushall.mdx
   */
  flushall = (args) => new FlushAllCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/flushdb
   * @see node_modules/@upstash/redis/docs/commands/server/flushdb.mdx
   */
  flushdb = (...args) => new FlushDBCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geoadd
   */
  geoadd = (...args) => new GeoAddCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geopos
   */
  geopos = (...args) => new GeoPosCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geodist
   */
  geodist = (...args) => new GeoDistCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geohash
   */
  geohash = (...args) => new GeoHashCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geosearch
   */
  geosearch = (...args) => new GeoSearchCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/geosearchstore
   */
  geosearchstore = (...args) => new GeoSearchStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/get
   * @see node_modules/@upstash/redis/docs/commands/string/get.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  get = (...args) => new GetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/getbit
   * @see node_modules/@upstash/redis/docs/commands/bitmap/getbit.mdx
   */
  getbit = (...args) => new GetBitCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/getdel
   * @see node_modules/@upstash/redis/docs/commands/string/getdel.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getdel = (...args) => new GetDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/getex
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getex = (...args) => new GetExCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/getrange
   * @see node_modules/@upstash/redis/docs/commands/string/getrange.mdx
   */
  getrange = (...args) => new GetRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/getset
   * @see node_modules/@upstash/redis/docs/commands/string/getset.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  getset = (key, value) => new GetSetCommand([key, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hdel
   * @see node_modules/@upstash/redis/docs/commands/hash/hdel.mdx
   */
  hdel = (...args) => new HDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hexists
   * @see node_modules/@upstash/redis/docs/commands/hash/hexists.mdx
   */
  hexists = (...args) => new HExistsCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hexpire
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpire.mdx
   */
  hexpire = (...args) => new HExpireCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hexpireat
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpireat.mdx
   */
  hexpireat = (...args) => new HExpireAtCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hexpiretime
   * @see node_modules/@upstash/redis/docs/commands/hash/hexpiretime.mdx
   */
  hexpiretime = (...args) => new HExpireTimeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/httl
   * @see node_modules/@upstash/redis/docs/commands/hash/httl.mdx
   */
  httl = (...args) => new HTtlCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hpexpire
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpire.mdx
   */
  hpexpire = (...args) => new HPExpireCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hpexpireat
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpireat.mdx
   */
  hpexpireat = (...args) => new HPExpireAtCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hpexpiretime
   * @see node_modules/@upstash/redis/docs/commands/hash/hpexpiretime.mdx
   */
  hpexpiretime = (...args) => new HPExpireTimeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hpttl
   * @see node_modules/@upstash/redis/docs/commands/hash/hpttl.mdx
   */
  hpttl = (...args) => new HPTtlCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hpersist
   * @see node_modules/@upstash/redis/docs/commands/hash/hpersist.mdx
   */
  hpersist = (...args) => new HPersistCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hget
   * @see node_modules/@upstash/redis/docs/commands/hash/hget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  hget = (...args) => new HGetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hgetall
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetall.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetall returns a flat array instead, such as
   * ["text", "123", "version", "1"], and [] for a missing key.
   */
  hgetall = (...args) => new HGetAllCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hgetdel
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetdel.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetdel returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hgetdel = (...args) => new HGetDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hgetex
   * @see node_modules/@upstash/redis/docs/commands/hash/hgetex.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hgetex returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hgetex = (...args) => new HGetExCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hincrby
   * @see node_modules/@upstash/redis/docs/commands/hash/hincrby.mdx
   */
  hincrby = (...args) => new HIncrByCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hincrbyfloat
   * @see node_modules/@upstash/redis/docs/commands/hash/hincrbyfloat.mdx
   */
  hincrbyfloat = (...args) => new HIncrByFloatCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hkeys
   * @see node_modules/@upstash/redis/docs/commands/hash/hkeys.mdx
   */
  hkeys = (...args) => new HKeysCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hlen
   * @see node_modules/@upstash/redis/docs/commands/hash/hlen.mdx
   */
  hlen = (...args) => new HLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hmget
   * @see node_modules/@upstash/redis/docs/commands/hash/hmget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, hmget returns an array of values in field order instead,
   * such as ["123", null], with null for each field when the key is missing.
   */
  hmget = (...args) => new HMGetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hmset
   */
  hmset = (key, kv) => new HMSetCommand([key, kv], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hrandfield
   * @see node_modules/@upstash/redis/docs/commands/hash/hrandfield.mdx
   */
  hrandfield = (key, count, withValues) => new HRandFieldCommand([key, count, withValues], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hscan
   * @see node_modules/@upstash/redis/docs/commands/hash/hscan.mdx
   */
  hscan = (...args) => new HScanCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hset
   * @see node_modules/@upstash/redis/docs/commands/hash/hset.mdx
   */
  hset = (key, kv) => new HSetCommand([key, kv], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hsetex
   * @see node_modules/@upstash/redis/docs/commands/hash/hsetex.mdx
   */
  hsetex = (...args) => new HSetExCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hsetnx
   * @see node_modules/@upstash/redis/docs/commands/hash/hsetnx.mdx
   */
  hsetnx = (key, field, value) => new HSetNXCommand([key, field, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hstrlen
   * @see node_modules/@upstash/redis/docs/commands/hash/hstrlen.mdx
   */
  hstrlen = (...args) => new HStrLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/hvals
   * @see node_modules/@upstash/redis/docs/commands/hash/hvals.mdx
   */
  hvals = (...args) => new HValsCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/incr
   * @see node_modules/@upstash/redis/docs/commands/string/incr.mdx
   */
  incr = (...args) => new IncrCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/incrby
   * @see node_modules/@upstash/redis/docs/commands/string/incrby.mdx
   */
  incrby = (...args) => new IncrByCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/incrbyfloat
   * @see node_modules/@upstash/redis/docs/commands/string/incrbyfloat.mdx
   */
  incrbyfloat = (...args) => new IncrByFloatCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/keys
   * @see node_modules/@upstash/redis/docs/commands/generic/keys.mdx
   */
  keys = (...args) => new KeysCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lindex
   * @see node_modules/@upstash/redis/docs/commands/list/lindex.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lindex = (...args) => new LIndexCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/linsert
   * @see node_modules/@upstash/redis/docs/commands/list/linsert.mdx
   */
  linsert = (key, direction, pivot, value) => new LInsertCommand([key, direction, pivot, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/llen
   * @see node_modules/@upstash/redis/docs/commands/list/llen.mdx
   */
  llen = (...args) => new LLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lmove
   * @see node_modules/@upstash/redis/docs/commands/list/lmove.mdx
   */
  lmove = (...args) => new LMoveCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lpop
   * @see node_modules/@upstash/redis/docs/commands/list/lpop.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lpop = (...args) => new LPopCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lmpop
   */
  lmpop = (...args) => new LmPopCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lpos
   * @see node_modules/@upstash/redis/docs/commands/list/lpos.mdx
   */
  lpos = (...args) => new LPosCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lpush
   * @see node_modules/@upstash/redis/docs/commands/list/lpush.mdx
   */
  lpush = (key, ...elements) => new LPushCommand([key, ...elements], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lpushx
   * @see node_modules/@upstash/redis/docs/commands/list/lpushx.mdx
   */
  lpushx = (key, ...elements) => new LPushXCommand([key, ...elements], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lrange
   * @see node_modules/@upstash/redis/docs/commands/list/lrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  lrange = (...args) => new LRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lrem
   * @see node_modules/@upstash/redis/docs/commands/list/lrem.mdx
   */
  lrem = (key, count, value) => new LRemCommand([key, count, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/lset
   * @see node_modules/@upstash/redis/docs/commands/list/lset.mdx
   */
  lset = (key, index, value) => new LSetCommand([key, index, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/ltrim
   * @see node_modules/@upstash/redis/docs/commands/list/ltrim.mdx
   */
  ltrim = (...args) => new LTrimCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/mget
   * @see node_modules/@upstash/redis/docs/commands/string/mget.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  mget = (...args) => new MGetCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/mset
   * @see node_modules/@upstash/redis/docs/commands/string/mset.mdx
   */
  mset = (kv) => new MSetCommand([kv], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/msetnx
   * @see node_modules/@upstash/redis/docs/commands/string/msetnx.mdx
   */
  msetnx = (kv) => new MSetNXCommand([kv], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/persist
   * @see node_modules/@upstash/redis/docs/commands/generic/persist.mdx
   */
  persist = (...args) => new PersistCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/pexpire
   * @see node_modules/@upstash/redis/docs/commands/generic/pexpire.mdx
   */
  pexpire = (...args) => new PExpireCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/pexpireat
   * @see node_modules/@upstash/redis/docs/commands/generic/pexpireat.mdx
   */
  pexpireat = (...args) => new PExpireAtCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/pfadd
   */
  pfadd = (...args) => new PfAddCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/pfcount
   */
  pfcount = (...args) => new PfCountCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/pfmerge
   */
  pfmerge = (...args) => new PfMergeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/ping
   * @see node_modules/@upstash/redis/docs/commands/auth/ping.mdx
   */
  ping = (args) => new PingCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/psetex
   */
  psetex = (key, ttl, value) => new PSetEXCommand([key, ttl, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/psubscribe
   * @see node_modules/@upstash/redis/docs/commands/pubsub/psubscribe.mdx
   * Messages are JSON-parsed automatically: a published "123" arrives as the number 123. Unlike
   * subscribe, a message that is not valid JSON (such as "hello") never reaches the listener and
   * emits an "error" event instead. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  psubscribe = (patterns) => {
    const patternArray = Array.isArray(patterns) ? patterns : [patterns];
    return new Subscriber(this.client, patternArray, true, this.opts);
  };
  /**
   * @see https://redis.io/commands/pttl
   * @see node_modules/@upstash/redis/docs/commands/generic/pttl.mdx
   */
  pttl = (...args) => new PTtlCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/publish
   * @see node_modules/@upstash/redis/docs/commands/pubsub/publish.mdx
   */
  publish = (...args) => new PublishCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/randomkey
   * @see node_modules/@upstash/redis/docs/commands/generic/randomkey.mdx
   */
  randomkey = () => new RandomKeyCommand().exec(this.client);
  /**
   * @see https://redis.io/commands/rename
   * @see node_modules/@upstash/redis/docs/commands/generic/rename.mdx
   */
  rename = (...args) => new RenameCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/renamenx
   * @see node_modules/@upstash/redis/docs/commands/generic/renamenx.mdx
   */
  renamenx = (...args) => new RenameNXCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/rpop
   * @see node_modules/@upstash/redis/docs/commands/list/rpop.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  rpop = (...args) => new RPopCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/rpush
   * @see node_modules/@upstash/redis/docs/commands/list/rpush.mdx
   */
  rpush = (key, ...elements) => new RPushCommand([key, ...elements], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/rpushx
   * @see node_modules/@upstash/redis/docs/commands/list/rpushx.mdx
   */
  rpushx = (key, ...elements) => new RPushXCommand([key, ...elements], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sadd
   * @see node_modules/@upstash/redis/docs/commands/set/sadd.mdx
   */
  sadd = (key, member, ...members) => new SAddCommand([key, member, ...members], this.opts).exec(this.client);
  scan(cursor, opts) {
    return new ScanCommand([cursor, opts], this.opts).exec(this.client);
  }
  /**
   * @see https://redis.io/commands/scard
   * @see node_modules/@upstash/redis/docs/commands/set/scard.mdx
   */
  scard = (...args) => new SCardCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/script-exists
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_exists.mdx
   */
  scriptExists = (...args) => new ScriptExistsCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/script-flush
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_flush.mdx
   */
  scriptFlush = (...args) => new ScriptFlushCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/script-load
   * @see node_modules/@upstash/redis/docs/commands/scripts/script_load.mdx
   */
  scriptLoad = (...args) => new ScriptLoadCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sdiff
   * @see node_modules/@upstash/redis/docs/commands/set/sdiff.mdx
   */
  sdiff = (...args) => new SDiffCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sdiffstore
   * @see node_modules/@upstash/redis/docs/commands/set/sdiffstore.mdx
   */
  sdiffstore = (...args) => new SDiffStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/set
   * @see node_modules/@upstash/redis/docs/commands/string/set.mdx
   */
  set = (key, value, opts) => new SetCommand([key, value, opts], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/setbit
   * @see node_modules/@upstash/redis/docs/commands/bitmap/setbit.mdx
   */
  setbit = (...args) => new SetBitCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/setex
   */
  setex = (key, ttl, value) => new SetExCommand([key, ttl, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/setnx
   */
  setnx = (key, value) => new SetNxCommand([key, value], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/setrange
   * @see node_modules/@upstash/redis/docs/commands/string/setrange.mdx
   */
  setrange = (...args) => new SetRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sinter
   * @see node_modules/@upstash/redis/docs/commands/set/sinter.mdx
   */
  sinter = (...args) => new SInterCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sintercard
   */
  sintercard = (...args) => new SInterCardCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sinterstore
   * @see node_modules/@upstash/redis/docs/commands/set/sinterstore.mdx
   */
  sinterstore = (...args) => new SInterStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sismember
   * @see node_modules/@upstash/redis/docs/commands/set/sismember.mdx
   */
  sismember = (key, member) => new SIsMemberCommand([key, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/smismember
   * @see node_modules/@upstash/redis/docs/commands/set/smismember.mdx
   */
  smismember = (key, members) => new SMIsMemberCommand([key, members], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/smembers
   * @see node_modules/@upstash/redis/docs/commands/set/smembers.mdx
   */
  smembers = (...args) => new SMembersCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/smove
   * @see node_modules/@upstash/redis/docs/commands/set/smove.mdx
   */
  smove = (source, destination, member) => new SMoveCommand([source, destination, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/spop
   * @see node_modules/@upstash/redis/docs/commands/set/spop.mdx
   */
  spop = (...args) => new SPopCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/srandmember
   * @see node_modules/@upstash/redis/docs/commands/set/srandmember.mdx
   */
  srandmember = (...args) => new SRandMemberCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/srem
   * @see node_modules/@upstash/redis/docs/commands/set/srem.mdx
   */
  srem = (key, ...members) => new SRemCommand([key, ...members], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sscan
   * @see node_modules/@upstash/redis/docs/commands/set/sscan.mdx
   */
  sscan = (...args) => new SScanCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/strlen
   * @see node_modules/@upstash/redis/docs/commands/string/strlen.mdx
   */
  strlen = (...args) => new StrLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/subscribe
   * @see node_modules/@upstash/redis/docs/commands/pubsub/subscribe.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  subscribe = (channels) => {
    const channelArray = Array.isArray(channels) ? channels : [channels];
    return new Subscriber(this.client, channelArray, false, this.opts);
  };
  /**
   * @see https://redis.io/commands/sunion
   * @see node_modules/@upstash/redis/docs/commands/set/sunion.mdx
   */
  sunion = (...args) => new SUnionCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/sunionstore
   * @see node_modules/@upstash/redis/docs/commands/set/sunionstore.mdx
   */
  sunionstore = (...args) => new SUnionStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/time
   */
  time = () => new TimeCommand().exec(this.client);
  /**
   * @see https://redis.io/commands/touch
   * @see node_modules/@upstash/redis/docs/commands/generic/touch.mdx
   */
  touch = (...args) => new TouchCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/ttl
   * @see node_modules/@upstash/redis/docs/commands/generic/ttl.mdx
   */
  ttl = (...args) => new TtlCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/type
   * @see node_modules/@upstash/redis/docs/commands/generic/type.mdx
   */
  type = (...args) => new TypeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/unlink
   * @see node_modules/@upstash/redis/docs/commands/generic/unlink.mdx
   */
  unlink = (...args) => new UnlinkCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xadd
   * @see node_modules/@upstash/redis/docs/commands/stream/xadd.mdx
   */
  xadd = (...args) => new XAddCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xack
   * @see node_modules/@upstash/redis/docs/commands/stream/xack.mdx
   */
  xack = (...args) => new XAckCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xackdel
   * @see node_modules/@upstash/redis/docs/commands/stream/xackdel.mdx
   */
  xackdel = (...args) => new XAckDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xdel
   * @see node_modules/@upstash/redis/docs/commands/stream/xdel.mdx
   */
  xdel = (...args) => new XDelCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xdelex
   * @see node_modules/@upstash/redis/docs/commands/stream/xdelex.mdx
   */
  xdelex = (...args) => new XDelExCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xgroup
   * @see node_modules/@upstash/redis/docs/commands/stream/xgroup.mdx
   */
  xgroup = (...args) => new XGroupCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xread
   * @see node_modules/@upstash/redis/docs/commands/stream/xread.mdx
   */
  xread = (...args) => new XReadCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xreadgroup
   * @see node_modules/@upstash/redis/docs/commands/stream/xreadgroup.mdx
   */
  xreadgroup = (...args) => new XReadGroupCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xinfo
   * @see node_modules/@upstash/redis/docs/commands/stream/xinfo.mdx
   */
  xinfo = (...args) => new XInfoCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xlen
   * @see node_modules/@upstash/redis/docs/commands/stream/xlen.mdx
   */
  xlen = (...args) => new XLenCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xpending
   * @see node_modules/@upstash/redis/docs/commands/stream/xpending.mdx
   */
  xpending = (...args) => new XPendingCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xclaim
   * @see node_modules/@upstash/redis/docs/commands/stream/xclaim.mdx
   */
  xclaim = (...args) => new XClaimCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xautoclaim
   * @see node_modules/@upstash/redis/docs/commands/stream/xautoclaim.mdx
   */
  xautoclaim = (...args) => new XAutoClaim(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xtrim
   * @see node_modules/@upstash/redis/docs/commands/stream/xtrim.mdx
   */
  xtrim = (...args) => new XTrimCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xrange
   * @see node_modules/@upstash/redis/docs/commands/stream/xrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, xrange returns [id, [field, value, ...]] entries instead,
   * such as [["1790341484470-0", ["text", "123"]]], and [] for a missing key.
   */
  xrange = (...args) => new XRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/xrevrange
   * @see node_modules/@upstash/redis/docs/commands/stream/xrevrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   * With automaticDeserialization: false, xrevrange returns [id, [field, value, ...]] entries instead,
   * such as [["1790341484470-0", ["text", "123"]]], and [] for a missing key.
   */
  xrevrange = (...args) => new XRevRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zadd
   * @see node_modules/@upstash/redis/docs/commands/zset/zadd.mdx
   */
  zadd = (...args) => {
    if ("score" in args[1]) {
      return new ZAddCommand([args[0], args[1], ...args.slice(2)], this.opts).exec(
        this.client
      );
    }
    return new ZAddCommand(
      [args[0], args[1], ...args.slice(2)],
      this.opts
    ).exec(this.client);
  };
  /**
   * @see https://redis.io/commands/zcard
   * @see node_modules/@upstash/redis/docs/commands/zset/zcard.mdx
   */
  zcard = (...args) => new ZCardCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zcount
   * @see node_modules/@upstash/redis/docs/commands/zset/zcount.mdx
   */
  zcount = (...args) => new ZCountCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zdiffstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zdiffstore.mdx
   */
  zdiffstore = (...args) => new ZDiffStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zincrby
   * @see node_modules/@upstash/redis/docs/commands/zset/zincrby.mdx
   */
  zincrby = (key, increment, member) => new ZIncrByCommand([key, increment, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zinterstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zinterstore.mdx
   */
  zinterstore = (...args) => new ZInterStoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zlexcount
   * @see node_modules/@upstash/redis/docs/commands/zset/zlexcount.mdx
   */
  zlexcount = (...args) => new ZLexCountCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zmscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zmscore.mdx
   */
  zmscore = (...args) => new ZMScoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zpopmax
   * @see node_modules/@upstash/redis/docs/commands/zset/zpopmax.mdx
   */
  zpopmax = (...args) => new ZPopMaxCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zpopmin
   * @see node_modules/@upstash/redis/docs/commands/zset/zpopmin.mdx
   */
  zpopmin = (...args) => new ZPopMinCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zrange
   * @see node_modules/@upstash/redis/docs/commands/zset/zrange.mdx
   * Responses are JSON-parsed automatically: a stored "123" comes back as the number 123, "true" as
   * true, and '{"a":1}' as an object. Pass automaticDeserialization: false to the Redis constructor
   * to receive raw strings.
   */
  zrange = (...args) => new ZRangeCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zrank.mdx
   */
  zrank = (key, member) => new ZRankCommand([key, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zrem
   * @see node_modules/@upstash/redis/docs/commands/zset/zrem.mdx
   */
  zrem = (key, ...members) => new ZRemCommand([key, ...members], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zremrangebylex
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebylex.mdx
   */
  zremrangebylex = (...args) => new ZRemRangeByLexCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zremrangebyrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebyrank.mdx
   */
  zremrangebyrank = (...args) => new ZRemRangeByRankCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zremrangebyscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zremrangebyscore.mdx
   */
  zremrangebyscore = (...args) => new ZRemRangeByScoreCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zrevrank
   * @see node_modules/@upstash/redis/docs/commands/zset/zrevrank.mdx
   */
  zrevrank = (key, member) => new ZRevRankCommand([key, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zscan
   * @see node_modules/@upstash/redis/docs/commands/zset/zscan.mdx
   */
  zscan = (...args) => new ZScanCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zscore
   * @see node_modules/@upstash/redis/docs/commands/zset/zscore.mdx
   */
  zscore = (key, member) => new ZScoreCommand([key, member], this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zunion
   */
  zunion = (...args) => new ZUnionCommand(args, this.opts).exec(this.client);
  /**
   * @see https://redis.io/commands/zunionstore
   * @see node_modules/@upstash/redis/docs/commands/zset/zunionstore.mdx
   */
  zunionstore = (...args) => new ZUnionStoreCommand(args, this.opts).exec(this.client);
};
var VERSION = "v1.41.1";

// node_modules/@upstash/redis/nodejs.mjs
var BUILD = /* @__PURE__ */ Symbol("build");
var TextFieldBuilder = class _TextFieldBuilder {
  _noTokenize;
  _noStem;
  _from;
  constructor(noTokenize = { noTokenize: false }, noStem = { noStem: false }, from = { from: null }) {
    this._noTokenize = noTokenize;
    this._noStem = noStem;
    this._from = from;
  }
  noTokenize() {
    return new _TextFieldBuilder({ noTokenize: true }, this._noStem, this._from);
  }
  noStem() {
    return new _TextFieldBuilder(this._noTokenize, { noStem: true }, this._from);
  }
  from(field) {
    return new _TextFieldBuilder(this._noTokenize, this._noStem, { from: field });
  }
  [BUILD]() {
    return {
      type: "TEXT",
      ...this._noTokenize.noTokenize ? { noTokenize: true } : {},
      ...this._noStem.noStem ? { noStem: true } : {},
      ...this._from.from ? { from: this._from.from } : {}
    };
  }
};
var NumericFieldBuilder = class _NumericFieldBuilder {
  type;
  _from;
  constructor(type, from = { from: null }) {
    this.type = type;
    this._from = from;
  }
  from(field) {
    return new _NumericFieldBuilder(this.type, { from: field });
  }
  [BUILD]() {
    return this._from.from ? {
      type: this.type,
      fast: true,
      from: this._from.from
    } : {
      type: this.type,
      fast: true
    };
  }
};
var BoolFieldBuilder = class _BoolFieldBuilder {
  _fast;
  _from;
  constructor(fast = { fast: false }, from = { from: null }) {
    this._fast = fast;
    this._from = from;
  }
  fast() {
    return new _BoolFieldBuilder({ fast: true }, this._from);
  }
  from(field) {
    return new _BoolFieldBuilder(this._fast, { from: field });
  }
  [BUILD]() {
    const hasFast = this._fast.fast;
    const hasFrom = Boolean(this._from.from);
    if (hasFast && hasFrom) {
      return {
        type: "BOOL",
        fast: true,
        from: this._from.from
      };
    }
    if (hasFast) {
      return {
        type: "BOOL",
        fast: true
      };
    }
    if (hasFrom) {
      return {
        type: "BOOL",
        from: this._from.from
      };
    }
    return { type: "BOOL" };
  }
};
var DateFieldBuilder = class _DateFieldBuilder {
  _fast;
  _from;
  constructor(fast = { fast: false }, from = { from: null }) {
    this._fast = fast;
    this._from = from;
  }
  fast() {
    return new _DateFieldBuilder({ fast: true }, this._from);
  }
  from(field) {
    return new _DateFieldBuilder(this._fast, { from: field });
  }
  [BUILD]() {
    const hasFast = this._fast.fast;
    const hasFrom = Boolean(this._from.from);
    if (hasFast && hasFrom) {
      return {
        type: "DATE",
        fast: true,
        from: this._from.from
      };
    }
    if (hasFast) {
      return {
        type: "DATE",
        fast: true
      };
    }
    if (hasFrom) {
      return {
        type: "DATE",
        from: this._from.from
      };
    }
    return { type: "DATE" };
  }
};
var HybridFieldBuilder = class _HybridFieldBuilder {
  _noStem;
  _from;
  constructor(noStem = { noStem: false }, from = { from: null }) {
    this._noStem = noStem;
    this._from = from;
  }
  noStem() {
    return new _HybridFieldBuilder({ noStem: true }, this._from);
  }
  from(field) {
    return new _HybridFieldBuilder(this._noStem, { from: field });
  }
  [BUILD]() {
    return {
      type: "HYBRID",
      ...this._noStem.noStem ? { noStem: true } : {},
      ...this._from.from ? { from: this._from.from } : {}
    };
  }
};
var KeywordFieldBuilder = class {
  [BUILD]() {
    return { type: "KEYWORD" };
  }
};
var FacetFieldBuilder = class {
  [BUILD]() {
    return { type: "FACET" };
  }
};
if (typeof atob === "undefined") {
  global.atob = (b64) => Buffer.from(b64, "base64").toString("utf8");
}
var Redis2 = class _Redis extends Redis {
  /**
   * Create a new redis client by providing a custom `Requester` implementation
   *
   * @example
   * ```ts
   *
   * import { UpstashRequest, Requester, UpstashResponse, Redis } from "@upstash/redis"
   *
   *  const requester: Requester = {
   *    request: <TResult>(req: UpstashRequest): Promise<UpstashResponse<TResult>> => {
   *      // ...
   *    }
   *  }
   *
   * const redis = new Redis(requester)
   * ```
   */
  constructor(configOrRequester) {
    if ("request" in configOrRequester) {
      super(configOrRequester);
      return;
    }
    if (!configOrRequester.url) {
      console.warn(
        `[Upstash Redis] The 'url' property is missing or undefined in your Redis config.`
      );
    } else if (configOrRequester.url.startsWith(" ") || configOrRequester.url.endsWith(" ") || /\r|\n/.test(configOrRequester.url)) {
      console.warn(
        "[Upstash Redis] The redis url contains whitespace or newline, which can cause errors!"
      );
    }
    if (!configOrRequester.token) {
      console.warn(
        `[Upstash Redis] The 'token' property is missing or undefined in your Redis config.`
      );
    } else if (configOrRequester.token.startsWith(" ") || configOrRequester.token.endsWith(" ") || /\r|\n/.test(configOrRequester.token)) {
      console.warn(
        "[Upstash Redis] The redis token contains whitespace or newline, which can cause errors!"
      );
    }
    const client = new HttpClient({
      baseUrl: configOrRequester.url,
      retry: configOrRequester.retry,
      headers: { authorization: `Bearer ${configOrRequester.token}` },
      agent: configOrRequester.agent,
      responseEncoding: configOrRequester.responseEncoding,
      cache: configOrRequester.cache ?? "no-store",
      signal: configOrRequester.signal,
      keepAlive: configOrRequester.keepAlive,
      readYourWrites: configOrRequester.readYourWrites
    });
    const safeEnv = typeof process === "object" && process && typeof process.env === "object" && process.env ? process.env : {};
    super(client, {
      automaticDeserialization: configOrRequester.automaticDeserialization,
      enableTelemetry: configOrRequester.enableTelemetry ?? !safeEnv.UPSTASH_DISABLE_TELEMETRY,
      latencyLogging: configOrRequester.latencyLogging,
      enableAutoPipelining: configOrRequester.enableAutoPipelining
    });
    const nodeVersion = typeof process === "object" && process ? process.version : void 0;
    this.addTelemetry({
      runtime: (
        // @ts-expect-error to silence compiler
        typeof EdgeRuntime === "string" ? "edge-light" : nodeVersion ? `node@${nodeVersion}` : "unknown"
      ),
      platform: safeEnv.UPSTASH_CONSOLE ? "console" : safeEnv.VERCEL ? "vercel" : safeEnv.AWS_REGION ? "aws" : "unknown",
      sdk: `@upstash/redis@${VERSION}`
    });
    if (this.enableAutoPipelining) {
      return this.autoPipeline();
    }
  }
  /**
   * Create a new Upstash Redis instance from environment variables.
   *
   * Use this to automatically load connection secrets from your environment
   * variables. For instance when using the Vercel integration.
   *
   * This tries to load connection details from your environment using `process.env`:
   * - URL: `UPSTASH_REDIS_REST_URL` or fallback to `KV_REST_API_URL`
   * - Token: `UPSTASH_REDIS_REST_TOKEN` or fallback to `KV_REST_API_TOKEN`
   *
   * The fallback variables provide compatibility with Vercel KV and other platforms
   * that may use different naming conventions.
   */
  static fromEnv(config) {
    if (typeof process !== "object" || !process || typeof process.env !== "object" || !process.env) {
      throw new TypeError(
        '[Upstash Redis] Unable to get environment variables, `process.env` is undefined. If you are deploying to cloudflare, please import from "@upstash/redis/cloudflare" instead'
      );
    }
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    if (!url) {
      console.warn("[Upstash Redis] Unable to find environment variable: `UPSTASH_REDIS_REST_URL`");
    }
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!token) {
      console.warn(
        "[Upstash Redis] Unable to find environment variable: `UPSTASH_REDIS_REST_TOKEN`"
      );
    }
    return new _Redis({ ...config, url, token });
  }
};

// server/db.ts
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
dotenv.config();
var isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
var DATA_DIR = isServerless ? path.resolve("/tmp", "knotsnco_data") : path.resolve(process.cwd(), "server/data");
var ORDERS_FILE = path.join(DATA_DIR, "orders.json");
var WEBHOOKS_FILE = path.join(DATA_DIR, "webhooks.json");
var SUBSCRIBERS_FILE = path.join(DATA_DIR, "subscribers.json");
function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}
var cachedRedis = null;
function getRedisClient() {
  const hasEnv = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
  );
  if (!hasEnv) {
    cachedRedis = null;
    return null;
  }
  if (!cachedRedis) {
    try {
      cachedRedis = Redis2.fromEnv();
      console.log("\u26A1 [Database] Connected to Upstash Redis via Redis.fromEnv()");
    } catch (err) {
      console.warn("[Database] Redis.fromEnv() initialization failed:", err?.message || err);
      return null;
    }
  }
  return cachedRedis;
}
var Database = class {
  constructor() {
    this.orders = /* @__PURE__ */ new Map();
    this.webhookEvents = /* @__PURE__ */ new Set();
    this.ordersByRazorpayId = /* @__PURE__ */ new Map();
    this.ordersByPaymentLinkId = /* @__PURE__ */ new Map();
    this.ordersByPaymentId = /* @__PURE__ */ new Map();
    this.verificationLocks = /* @__PURE__ */ new Set();
    this.initFileStore();
  }
  initFileStore() {
    if (!ensureDataDir()) return;
    try {
      if (fs.existsSync(ORDERS_FILE)) {
        const raw = fs.readFileSync(ORDERS_FILE, "utf-8");
        const data = JSON.parse(raw);
        if (data.orders) {
          for (const v of Object.values(data.orders)) {
            this.indexInMemory(v);
          }
        }
      }
      if (fs.existsSync(WEBHOOKS_FILE)) {
        const raw = fs.readFileSync(WEBHOOKS_FILE, "utf-8");
        const data = JSON.parse(raw);
        if (data.events) {
          for (const k of Object.keys(data.events)) {
            this.webhookEvents.add(k);
          }
        }
      }
    } catch {
    }
  }
  isConfigured() {
    return Boolean(
      process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN
    );
  }
  /**
   * Health check verifying Redis connectivity via PING command
   */
  async checkHealth() {
    const redis = getRedisClient();
    if (!redis) {
      return { ok: false, error: "unconfigured" };
    }
    const start = Date.now();
    try {
      const ping = await redis.ping();
      const latencyMs = Date.now() - start;
      return { ok: ping === "PONG", latencyMs };
    } catch (err) {
      return { ok: false, error: err?.message || "ping_failed" };
    }
  }
  indexInMemory(order) {
    this.orders.set(order.orderReference, order);
    if (order.razorpay?.orderId) {
      this.ordersByRazorpayId.set(order.razorpay.orderId, order.orderReference);
    }
    if (order.razorpay?.paymentLinkId) {
      this.ordersByPaymentLinkId.set(order.razorpay.paymentLinkId, order.orderReference);
    }
    if (order.razorpay?.paymentId) {
      this.ordersByPaymentId.set(order.razorpay.paymentId, order.orderReference);
    }
  }
  persistOrdersToFile() {
    if (!ensureDataDir()) return;
    try {
      const obj = {};
      for (const [k, v] of this.orders.entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(ORDERS_FILE, JSON.stringify({ orders: obj }, null, 2), "utf-8");
    } catch {
    }
  }
  persistWebhookEventToFile(record) {
    if (!ensureDataDir()) return;
    try {
      let events = {};
      if (fs.existsSync(WEBHOOKS_FILE)) {
        const raw = fs.readFileSync(WEBHOOKS_FILE, "utf-8");
        const data = JSON.parse(raw);
        events = data.events || {};
      }
      events[record.eventId] = record;
      fs.writeFileSync(WEBHOOKS_FILE, JSON.stringify({ events }, null, 2), "utf-8");
    } catch {
    }
  }
  // ─── Orders API (Durable Redis Persistence) ─────────────────────────────────
  async saveOrder(order) {
    order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.indexInMemory(order);
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.set(`order:${order.orderReference}`, JSON.stringify(order));
        if (order.razorpay?.orderId) {
          await redis.set(`idx:rzp_order:${order.razorpay.orderId}`, order.orderReference);
        }
        if (order.razorpay?.paymentLinkId) {
          await redis.set(`idx:plink:${order.razorpay.paymentLinkId}`, order.orderReference);
        }
        if (order.razorpay?.paymentId) {
          await redis.set(`idx:pay:${order.razorpay.paymentId}`, order.orderReference);
        }
        await redis.sadd("orders:all", order.orderReference);
        const isConfirmedOrder = order.status === "PAID" || order.status === "PAYMENT_CAPTURED_SHOPIFY_PENDING" || Boolean(order.shopify?.orderId);
        if (isConfirmedOrder) {
          const normEmail = (order.customer?.email || "").trim().toLowerCase();
          const digits = (order.customer?.phone || "").replace(/\D/g, "");
          const normPhone = digits.length >= 10 ? digits.slice(-10) : "";
          if (normEmail) {
            await redis.sadd("customers:paid_emails", normEmail);
          }
          if (normPhone) {
            await redis.sadd("customers:paid_phones", normPhone);
          }
        }
      } catch (err) {
        console.error("[Database:Redis] saveOrder error:", err?.message || err);
      }
    }
    this.persistOrdersToFile();
    return order;
  }
  async getOrderByReference(orderReference) {
    if (!orderReference) return void 0;
    const redis = getRedisClient();
    if (redis) {
      try {
        const raw = await redis.get(`order:${orderReference}`);
        if (raw) {
          const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
          this.indexInMemory(parsed);
          return parsed;
        }
      } catch (err) {
        console.warn("[Database:Redis] getOrderByReference error:", err?.message || err);
      }
    }
    return this.orders.get(orderReference);
  }
  async getOrderByRazorpayOrderId(razorpayOrderId) {
    if (!razorpayOrderId) return void 0;
    const redis = getRedisClient();
    if (redis) {
      try {
        const ref2 = await redis.get(`idx:rzp_order:${razorpayOrderId}`);
        if (ref2) {
          return this.getOrderByReference(ref2);
        }
      } catch (err) {
        console.warn("[Database:Redis] getOrderByRazorpayOrderId error:", err?.message || err);
      }
    }
    const ref = this.ordersByRazorpayId.get(razorpayOrderId);
    if (ref) return this.orders.get(ref);
    for (const order of this.orders.values()) {
      if (order.razorpay?.orderId === razorpayOrderId) return order;
    }
    return void 0;
  }
  async getOrderByPaymentLinkId(paymentLinkId) {
    if (!paymentLinkId) return void 0;
    const redis = getRedisClient();
    if (redis) {
      try {
        const ref2 = await redis.get(`idx:plink:${paymentLinkId}`);
        if (ref2) {
          return this.getOrderByReference(ref2);
        }
      } catch (err) {
        console.warn("[Database:Redis] getOrderByPaymentLinkId error:", err?.message || err);
      }
    }
    const ref = this.ordersByPaymentLinkId.get(paymentLinkId);
    if (ref) return this.orders.get(ref);
    for (const order of this.orders.values()) {
      if (order.razorpay?.paymentLinkId === paymentLinkId) return order;
    }
    return void 0;
  }
  async getOrderByPaymentId(paymentId) {
    if (!paymentId) return void 0;
    const redis = getRedisClient();
    if (redis) {
      try {
        const ref2 = await redis.get(`idx:pay:${paymentId}`);
        if (ref2) {
          return this.getOrderByReference(ref2);
        }
      } catch (err) {
        console.warn("[Database:Redis] getOrderByPaymentId error:", err?.message || err);
      }
    }
    const ref = this.ordersByPaymentId.get(paymentId);
    if (ref) return this.orders.get(ref);
    for (const order of this.orders.values()) {
      if (order.razorpay?.paymentId === paymentId) return order;
    }
    return void 0;
  }
  async getAllOrders() {
    const redis = getRedisClient();
    if (redis) {
      try {
        const refs = await redis.smembers("orders:all");
        if (refs && refs.length > 0) {
          const orders = [];
          for (const ref of refs) {
            const ord = await this.getOrderByReference(String(ref));
            if (ord) orders.push(ord);
          }
          return orders;
        }
      } catch (err) {
        console.warn("[Database:Redis] getAllOrders error:", err?.message || err);
      }
    }
    return Array.from(this.orders.values());
  }
  /**
   * Checks whether an email or 10-digit phone already belongs to a confirmed/paid prior order.
   * Pending/abandoned checkout sessions do NOT disqualify a first-time buyer.
   */
  async hasCustomerOrderedBefore(email, phone) {
    const normEmail = (email || "").trim().toLowerCase();
    const digits = (phone || "").replace(/\D/g, "");
    const normPhone = digits.length >= 10 ? digits.slice(-10) : "";
    if (!normEmail && !normPhone) return false;
    const redis = getRedisClient();
    if (redis) {
      try {
        if (normEmail) {
          const emailSeen = await redis.sismember("customers:paid_emails", normEmail);
          if (emailSeen === 1) return true;
        }
        if (normPhone) {
          const phoneSeen = await redis.sismember("customers:paid_phones", normPhone);
          if (phoneSeen === 1) return true;
        }
      } catch (err) {
        console.warn("[Database:Redis] hasCustomerOrderedBefore index check failed:", err?.message || err);
      }
    }
    const allOrders = await this.getAllOrders();
    for (const order of allOrders) {
      const isConfirmed = order.status === "PAID" || order.status === "PAYMENT_CAPTURED_SHOPIFY_PENDING" || Boolean(order.shopify?.orderId);
      if (!isConfirmed) continue;
      const orderEmail = (order.customer?.email || "").trim().toLowerCase();
      const orderDigits = (order.customer?.phone || "").replace(/\D/g, "");
      const orderPhone = orderDigits.length >= 10 ? orderDigits.slice(-10) : "";
      if (normEmail && orderEmail && orderEmail === normEmail) return true;
      if (normPhone && orderPhone && orderPhone === normPhone) return true;
    }
    return false;
  }
  // ─── Webhook Deduplication API (Atomic SETNX) ───────────────────────────────
  async hasWebhookEvent(eventId) {
    if (!eventId) return false;
    const redis = getRedisClient();
    if (redis) {
      try {
        const exists = await redis.exists(`webhook:event:${eventId}`);
        if (exists === 1) return true;
      } catch (err) {
        console.warn("[Database:Redis] hasWebhookEvent error:", err?.message || err);
      }
    }
    return this.webhookEvents.has(eventId);
  }
  /**
   * Atomically records a webhook event. Returns true if this is a NEW event,
   * or false if it was already recorded by another concurrent request.
   */
  async recordWebhookEvent(record) {
    if (!record?.eventId) return false;
    const redis = getRedisClient();
    if (redis) {
      try {
        const setResult = await redis.set(
          `webhook:event:${record.eventId}`,
          JSON.stringify(record),
          { nx: true, ex: 2592e3 }
        );
        const isNew = setResult !== null;
        if (isNew) {
          this.webhookEvents.add(record.eventId);
          this.persistWebhookEventToFile(record);
        }
        return isNew;
      } catch (err) {
        console.warn("[Database:Redis] recordWebhookEvent error:", err?.message || err);
      }
    }
    if (this.webhookEvents.has(record.eventId)) {
      return false;
    }
    this.webhookEvents.add(record.eventId);
    this.persistWebhookEventToFile(record);
    return true;
  }
  // ─── Distributed Lock for Concurrency Safety & Idempotency ───────────────────
  /**
   * Acquires a distributed lock on order verification to prevent concurrent
   * executions between customer browser redirects and webhook events.
   */
  async acquireVerificationLock(orderReference, ttlSeconds = 30) {
    if (!orderReference) return false;
    const redis = getRedisClient();
    if (redis) {
      try {
        const lock = await redis.set(
          `lock:verify:${orderReference}`,
          Date.now().toString(),
          { nx: true, ex: ttlSeconds }
        );
        return lock !== null;
      } catch (err) {
        console.warn("[Database:Redis] acquireVerificationLock error:", err?.message || err);
      }
    }
    if (this.verificationLocks.has(orderReference)) {
      return false;
    }
    this.verificationLocks.add(orderReference);
    return true;
  }
  async releaseVerificationLock(orderReference) {
    if (!orderReference) return;
    this.verificationLocks.delete(orderReference);
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.del(`lock:verify:${orderReference}`);
      } catch (err) {
        console.warn("[Database:Redis] releaseVerificationLock error:", err?.message || err);
      }
    }
  }
  async saveNewsletterSubscriber(rawEmail, source = "first-order-10-popup") {
    const email = rawEmail.trim().toLowerCase();
    const record = {
      email,
      source,
      promoCode: "WELCOME10",
      subscribedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    let alreadySubscribed = false;
    const redis = getRedisClient();
    if (redis) {
      try {
        const added = await redis.sadd("newsletter:subscribers", email);
        alreadySubscribed = added === 0;
        await redis.hset("newsletter:subscriber_records", { [email]: JSON.stringify(record) });
      } catch (err) {
        console.warn("[Database:Redis] saveNewsletterSubscriber error:", err?.message || err);
      }
    }
    if (ensureDataDir()) {
      try {
        let subscribers = {};
        if (fs.existsSync(SUBSCRIBERS_FILE)) {
          const parsed = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, "utf-8"));
          subscribers = parsed.subscribers || {};
        }
        if (subscribers[email]) alreadySubscribed = true;
        subscribers[email] = record;
        fs.writeFileSync(SUBSCRIBERS_FILE, JSON.stringify({ subscribers }, null, 2), "utf-8");
      } catch {
      }
    }
    return { email, alreadySubscribed };
  }
};
var db = new Database();

// server/services/razorpay.ts
import crypto from "crypto";
function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
  return { keyId, keySecret, webhookSecret };
}
function getBasicAuthHeader(keyId, keySecret) {
  const credentials = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return `Basic ${credentials}`;
}
async function createRazorpayOrder(params) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    console.warn("\u26A0\uFE0F Razorpay credentials missing in environment (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Using mock test order.");
    return {
      id: `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      amount: params.amountInPaise,
      currency: "INR",
      receipt: params.orderReference,
      status: "created"
    };
  }
  const payload = {
    amount: params.amountInPaise,
    currency: "INR",
    receipt: params.orderReference,
    notes: {
      orderReference: params.orderReference,
      customerName: params.customer?.name || "",
      customerEmail: params.customer?.email || "",
      customerPhone: params.customer?.phone || "",
      ...params.notes || {}
    }
  };
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: getBasicAuthHeader(keyId, keySecret)
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Razorpay Orders API Error (${response.status}): ${errorText}`);
  }
  return await response.json();
}
async function createRazorpayPaymentLink(params) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    console.warn("\u26A0\uFE0F Razorpay credentials missing. Using mock test payment link.");
    return {
      id: `plink_mock_${Date.now()}`,
      short_url: `http://localhost:3000/#order-confirmation?orderRef=${params.orderReference}`,
      status: "created",
      reference_id: params.orderReference
    };
  }
  const payload = {
    amount: params.amountInPaise,
    currency: "INR",
    accept_partial: false,
    reference_id: params.orderReference,
    description: params.description || `Knotsnco Handmade Order #${params.orderReference}`,
    customer: {
      name: params.customer.name,
      email: params.customer.email,
      contact: params.customer.phone
    },
    notify: {
      sms: true,
      email: true
    },
    reminder_enable: false,
    callback_url: params.callbackUrl,
    callback_method: "get",
    notes: {
      orderReference: params.orderReference
    }
  };
  const response = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: getBasicAuthHeader(keyId, keySecret)
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Razorpay Payment Link API Error (${response.status}): ${errorText}`);
  }
  return await response.json();
}
async function fetchRazorpayPayment(paymentId) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    if (paymentId.startsWith("pay_mock_") || paymentId.startsWith("pay_test_")) {
      return {
        id: paymentId,
        status: "captured",
        currency: "INR",
        method: "upi"
      };
    }
    throw new Error("Razorpay keys not configured on server");
  }
  const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
    method: "GET",
    headers: {
      Authorization: getBasicAuthHeader(keyId, keySecret)
    }
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch Razorpay payment (${response.status}): ${errorText}`);
  }
  return await response.json();
}
function safeTimingEqual(expected, actual) {
  if (!expected || !actual) return false;
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(actual, "hex");
  if (expectedBuf.length === 0 || actualBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
function verifyStandardCheckoutSignature(params) {
  const { keySecret } = getRazorpayConfig();
  if ((!keySecret || keySecret === "test_secret") && params.signature === "test_signature_valid") {
    return true;
  }
  if (!keySecret) {
    console.error("Cannot verify signature: RAZORPAY_KEY_SECRET is not set.");
    return false;
  }
  const payload = `${params.orderId}|${params.paymentId}`;
  const expectedSignature = crypto.createHmac("sha256", keySecret).update(payload).digest("hex");
  return safeTimingEqual(expectedSignature, params.signature);
}
function verifyPaymentLinkSignature(params) {
  const { keySecret } = getRazorpayConfig();
  if ((!keySecret || keySecret === "test_secret") && params.signature === "test_signature_valid") {
    return true;
  }
  if (!keySecret) {
    console.error("Cannot verify signature: RAZORPAY_KEY_SECRET is not set.");
    return false;
  }
  const payload = `${params.paymentLinkId}|${params.paymentLinkReferenceId}|${params.paymentLinkStatus}|${params.paymentId}`;
  const expectedSignature = crypto.createHmac("sha256", keySecret).update(payload).digest("hex");
  return safeTimingEqual(expectedSignature, params.signature);
}
function verifyWebhookSignature(rawBody, signature) {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) {
    console.error("Cannot verify webhook signature: RAZORPAY_WEBHOOK_SECRET is not set.");
    return false;
  }
  const expectedSignature = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeTimingEqual(expectedSignature, signature);
}

// server/services/shopifyAdmin.ts
var cachedAdminToken = null;
var inFlightTokenPromise = null;
async function fetchNewAccessToken() {
  const clientId = process.env.SHOPIFY_CLIENT_ID;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET;
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN || process.env.VITE_SHOPIFY_STORE_DOMAIN || "04wv6h-ut.myshopify.com";
  if (process.env.MOCK_SHOPIFY === "true") {
    return "mock_admin_token";
  }
  if (!clientId || !clientSecret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[ShopifyAdmin] Missing credentials: SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET are required in production."
      );
    }
    return "mock_admin_token";
  }
  const tokenEndpoint = `https://${storeDomain}/admin/oauth/access_token`;
  const params = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret
  });
  let response;
  try {
    response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body: params.toString()
    });
  } catch (netErr) {
    throw new Error(`[ShopifyAdmin] Network error connecting to Shopify OAuth: ${netErr?.message || netErr}`);
  }
  if (!response.ok) {
    const rawBody = await response.text();
    let sanitizedError = "";
    try {
      const parsedJson = JSON.parse(rawBody);
      sanitizedError = parsedJson.error_description || parsedJson.error || parsedJson.errors || "";
    } catch {
      const match = rawBody.match(/Oauth error ([^<:\n]+)(?::\s*([^<\n]+))?/i) || rawBody.match(/<title>([^<]+)<\/title>/i);
      if (match) {
        sanitizedError = (match[2] ? `${match[1]}: ${match[2]}` : match[1]).trim();
      } else {
        sanitizedError = `HTTP ${response.status} ${response.statusText}`;
      }
    }
    if (sanitizedError.includes("shop_not_permitted") || rawBody.includes("shop_not_permitted")) {
      throw new Error(
        `[ShopifyAdmin] Shopify OAuth Error: shop_not_permitted. Ensure the app "Knotsnco Backend Integration" is installed and approved on store "${storeDomain}".`
      );
    }
    if (sanitizedError.includes("application_cannot_be_found") || rawBody.includes("application_cannot_be_found")) {
      throw new Error(
        `[ShopifyAdmin] Shopify OAuth Error: application_cannot_be_found. The SHOPIFY_CLIENT_ID does not match an app registered for store "${storeDomain}".`
      );
    }
    if (sanitizedError.includes("invalid_client") || sanitizedError.includes("invalid_request")) {
      throw new Error(
        `[ShopifyAdmin] Shopify OAuth Error: invalid_client/invalid_request. Verify SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET.`
      );
    }
    throw new Error(
      `[ShopifyAdmin] Failed to obtain Shopify Admin access token (HTTP ${response.status}): ${sanitizedError}`
    );
  }
  const data = await response.json();
  if (!data.access_token) {
    throw new Error("[ShopifyAdmin] Shopify OAuth response did not contain an access_token.");
  }
  const expiresInSec = typeof data.expires_in === "number" ? data.expires_in : 86400;
  const now = Date.now();
  cachedAdminToken = {
    token: data.access_token,
    expiresAt: now + expiresInSec * 1e3,
    scope: data.scope
  };
  return data.access_token;
}
async function getShopifyAdminAccessToken() {
  const now = Date.now();
  if (cachedAdminToken && cachedAdminToken.expiresAt - 3e5 > now) {
    return cachedAdminToken.token;
  }
  if (inFlightTokenPromise) {
    return inFlightTokenPromise;
  }
  inFlightTokenPromise = fetchNewAccessToken().finally(() => {
    inFlightTokenPromise = null;
  });
  return inFlightTokenPromise;
}
function getShopifyAdminConfig() {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN || process.env.VITE_SHOPIFY_STORE_DOMAIN || "04wv6h-ut.myshopify.com";
  const apiVersion = process.env.SHOPIFY_ADMIN_API_VERSION || "2026-10";
  return { storeDomain, apiVersion };
}
var ORDER_CREATE_MUTATION = `
  mutation OrderCreate($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) {
    orderCreate(order: $order, options: $options) {
      order {
        id
        name
        displayFinancialStatus
        createdAt
        totalPriceSet {
          shopMoney {
            amount
            currencyCode
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;
function buildShopifyOrderCreatePayload(order, razorpayPaymentId) {
  const nameParts = (order.customer.name || "").trim().split(" ");
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || "";
  const lineItems = order.items.map((item) => ({
    variantId: item.variantId.startsWith("gid://") ? item.variantId : `gid://shopify/ProductVariant/${item.variantId}`,
    quantity: item.quantity,
    priceSet: {
      shopMoney: {
        amount: Number(item.unitPrice).toFixed(2),
        currencyCode: "INR"
      }
    }
  }));
  const finalAmountStr = Number(order.pricing.finalAmount).toFixed(2);
  const orderInput = {
    lineItems,
    financialStatus: "PAID",
    transactions: [
      {
        kind: "SALE",
        status: "SUCCESS",
        gateway: "Razorpay",
        amountSet: {
          shopMoney: {
            amount: finalAmountStr,
            currencyCode: "INR"
          }
        },
        authorizationCode: razorpayPaymentId
      }
    ],
    email: order.customer.email,
    phone: order.customer.phone || void 0,
    shippingAddress: {
      address1: order.shippingAddress.address1,
      address2: order.shippingAddress.address2 || "",
      city: order.shippingAddress.city,
      province: order.shippingAddress.province || order.shippingAddress.state || "",
      zip: order.shippingAddress.zip,
      country: "India",
      countryCode: "IN",
      firstName,
      lastName,
      phone: order.customer.phone || void 0
    },
    billingAddress: {
      address1: order.billingAddress.address1 || order.shippingAddress.address1,
      address2: order.billingAddress.address2 || order.shippingAddress.address2 || "",
      city: order.billingAddress.city || order.shippingAddress.city,
      province: order.billingAddress.province || order.billingAddress.state || order.shippingAddress.province || "",
      zip: order.billingAddress.zip || order.shippingAddress.zip,
      country: "India",
      countryCode: "IN",
      firstName,
      lastName,
      phone: order.customer.phone || void 0
    },
    shippingLines: [
      {
        title: order.pricing.shippingCharge === 0 ? "Free Standard Delivery" : "Standard Delivery",
        priceSet: {
          shopMoney: {
            amount: Number(order.pricing.shippingCharge || 0).toFixed(2),
            currencyCode: "INR"
          }
        }
      }
    ],
    note: `Order placed via Knotsnco Headless Storefront. Internal Ref: ${order.orderReference}. Razorpay Payment ID: ${razorpayPaymentId}`,
    tags: ["Knotsnco Headless", "Razorpay Paid", `Ref:${order.orderReference}`],
    customAttributes: [
      { key: "knotsnco_order_ref", value: order.orderReference },
      { key: "razorpay_payment_id", value: razorpayPaymentId }
    ]
  };
  if (Number(order.pricing.discount) > 0) {
    orderInput.discountCode = {
      itemFixedDiscountCode: {
        code: order.pricing.discountCode || "KNOTSREWARD",
        amountSet: {
          shopMoney: {
            amount: Number(order.pricing.discount).toFixed(2),
            currencyCode: "INR"
          }
        }
      }
    };
    if (order.pricing.discountCode) {
      orderInput.tags.push(`Reward:${order.pricing.discountCode}`);
    }
  }
  const optionsInput = {
    inventoryBehaviour: "DECREMENT_OBEYING_POLICY",
    sendReceipt: true
    // Triggers Shopify's automated order confirmation email to the customer
  };
  return {
    order: orderInput,
    options: optionsInput
  };
}
async function createShopifyAdminOrder(order, razorpayPaymentId) {
  const { storeDomain, apiVersion } = getShopifyAdminConfig();
  const adminAccessToken = await getShopifyAdminAccessToken();
  if (order.shopify?.orderId && order.shopify?.orderNumber) {
    console.log(`[ShopifyAdmin] Order ${order.orderReference} already has Shopify order ${order.shopify.orderNumber}. Skipping creation.`);
    return {
      orderId: order.shopify.orderId,
      orderNumber: order.shopify.orderNumber,
      financialStatus: "PAID",
      createdAt: order.shopify.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  if (adminAccessToken === "mock_admin_token") {
    console.warn(
      `[ShopifyAdmin] \u26A0\uFE0F Running in mock mode. Simulating verified order creation for ${order.orderReference}.`
    );
    const mockOrderNumber = `#KNOTS-${Math.floor(1e3 + Math.random() * 9e3)}`;
    const mockOrderId = `gid://shopify/Order/mock_${Date.now()}`;
    return {
      orderId: mockOrderId,
      orderNumber: mockOrderNumber,
      financialStatus: "PAID",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const endpoint = `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`;
  const { order: orderInput, options: optionsInput } = buildShopifyOrderCreatePayload(order, razorpayPaymentId);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": adminAccessToken
    },
    body: JSON.stringify({
      query: ORDER_CREATE_MUTATION,
      variables: {
        order: orderInput,
        options: optionsInput
      }
    })
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Shopify Admin API HTTP ${response.status}: ${errorText}`);
  }
  const result = await response.json();
  if (result.errors && result.errors.length > 0) {
    const msg = result.errors.map((e) => e.message).join(", ");
    throw new Error(`Shopify Admin GraphQL Error: ${msg}`);
  }
  const orderData = result.data?.orderCreate?.order;
  const userErrors = result.data?.orderCreate?.userErrors;
  if (userErrors && userErrors.length > 0) {
    const msg = userErrors.map((e) => `${e.field?.join(".")}: ${e.message}`).join(", ");
    throw new Error(`Shopify Order Creation Rejected: ${msg}`);
  }
  if (!orderData || !orderData.id) {
    throw new Error("Shopify Admin API did not return a valid order object.");
  }
  console.log(`[ShopifyAdmin] Successfully created Shopify order ${orderData.name} (${orderData.id}) for Ref ${order.orderReference}`);
  return {
    orderId: orderData.id,
    orderNumber: orderData.name,
    financialStatus: orderData.displayFinancialStatus || "PAID",
    createdAt: orderData.createdAt
  };
}
async function shopifyCustomerHasPriorOrders(email, phone) {
  const safeEmail = (email || "").replace(/["\\]/g, "").trim().toLowerCase();
  const digits = (phone || "").replace(/\D/g, "");
  const normPhone = digits.length >= 10 ? digits.slice(-10) : "";
  if (!safeEmail && !normPhone) return false;
  try {
    const { storeDomain, apiVersion } = getShopifyAdminConfig();
    const adminAccessToken = await getShopifyAdminAccessToken();
    if (adminAccessToken === "mock_admin_token") {
      return false;
    }
    const endpoint = `https://${storeDomain}/admin/api/${apiVersion}/graphql.json`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const queries = [];
      const variables = {};
      const varDecls = [];
      if (safeEmail) {
        varDecls.push("$qEmail: String!");
        variables.qEmail = `status:any -status:cancelled email:"${safeEmail}"`;
        queries.push(`byEmail: orders(first: 5, query: $qEmail) { edges { node { id displayFinancialStatus } } }`);
      }
      if (normPhone) {
        varDecls.push("$qPhone: String!");
        variables.qPhone = `status:any -status:cancelled "${normPhone}"`;
        queries.push(`byPhone: orders(first: 5, query: $qPhone) { edges { node { id displayFinancialStatus phone shippingAddress { phone } } } }`);
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": adminAccessToken
        },
        signal: controller.signal,
        body: JSON.stringify({
          query: `query(${varDecls.join(", ")}) { ${queries.join(" ")} }`,
          variables
        })
      });
      if (!res.ok) return false;
      const json = await res.json();
      const isConfirmedFinancialStatus = (st) => st !== "VOIDED" && st !== "REFUNDED" && st !== "EXPIRED";
      const emailHits = (json?.data?.byEmail?.edges || []).filter(
        (e) => isConfirmedFinancialStatus(e?.node?.displayFinancialStatus)
      );
      if (emailHits.length > 0) return true;
      const phoneHits = (json?.data?.byPhone?.edges || []).filter((e) => {
        if (!isConfirmedFinancialStatus(e?.node?.displayFinancialStatus)) return false;
        const p1 = (e?.node?.phone || "").replace(/\D/g, "").slice(-10);
        const p2 = (e?.node?.shippingAddress?.phone || "").replace(/\D/g, "").slice(-10);
        return p1 === normPhone || p2 === normPhone;
      });
      return phoneHits.length > 0;
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.warn("[ShopifyAdmin] Customer order check skipped:", err?.message || err);
    return false;
  }
}

// src/data/allProductsData.json
var allProductsData_default = [
  {
    id: "gid://shopify/Product/8606379737151",
    shopifyId: "gid://shopify/Product/8606379737151",
    variantId: "gid://shopify/ProductVariant/44858398572607",
    handle: "hello-kitty-plushie-bouquet",
    name: "Hello kitty plushie bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1300,
    originalPrice: null,
    discount: null,
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7162.jpg?v=1796817186",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7162.jpg?v=1796817186"
    ],
    colorSwatches: [
      "#FCE2EB",
      "#FAF4ED"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Congratulations",
      "Thank You"
    ],
    color: "Multi",
    description: "Why give generic bouquets to her when you can give her hello kitty bouquet? Something they can cherish in their rooms forever",
    tags: [],
    createdAt: "2026-12-09T11:48:06Z",
    publishedAt: "2026-12-09T11:53:10Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8606345560127",
    shopifyId: "gid://shopify/Product/8606345560127",
    variantId: "gid://shopify/ProductVariant/44858145996863",
    handle: "stitch-plushie-bouquet",
    name: "Stitch Plushie Bouquet | Handmade Crochet Gift Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1600,
    originalPrice: null,
    discount: null,
    badge: null,
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7163.jpg?v=1796816699",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7163.jpg?v=1796816699"
    ],
    colorSwatches: [
      "#FCE2EB",
      "#FAF4ED"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Congratulations",
      "Thank You"
    ],
    color: "Multi",
    description: "Skip the regular flowers and gift something that lasts. Our Stitch Plushie Bouquet pairs an adorable Stitch plushie with a beautifully arranged bouquet, handcrafted with love by KnotsNCo's artisans.It is a thoughtful, long-lasting gift that never wilts, perfect for: Birthdays and anniversaries Valentine's Day and surprise gifts Graduation and farewell gifts Stitch fans of every age Every KnotsNCo piece is handmade, so each bouquet has its own charm. Order online and gift something truly personal.",
    tags: [
      "anniversary gift",
      "birthday gift",
      "bouquet",
      "crochet bouquet",
      "gift bouquet",
      "gifts for her",
      "handmade gift",
      "plushie bouquet",
      "stitch"
    ],
    createdAt: "2026-12-09T11:37:00Z",
    publishedAt: "2026-12-09T11:37:12Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8606306402367",
    shopifyId: "gid://shopify/Product/8606306402367",
    variantId: "gid://shopify/ProductVariant/44857919045695",
    handle: "snoopy-plushie-bouquet",
    name: "Snoopy Plushie Bouquet | Handmade Crochet Gift Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2300,
    originalPrice: null,
    discount: null,
    badge: null,
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7154.jpg?v=1796816549",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/IMG_7154.jpg?v=1796816549"
    ],
    colorSwatches: [
      "#FCE2EB",
      "#FAF4ED"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Congratulations",
      "Thank You"
    ],
    color: "Multi",
    description: "Skip the regular flowers and gift something that lasts. Our Snoopy Plushie Bouquet pairs an adorable Snoopy plushie with a beautifully arranged bouquet, handcrafted with love by KnotsNCo's artisans.It is a thoughtful, long-lasting gift that never wilts, perfect for: Birthdays and anniversaries Valentine's Day and surprise gifts Graduation and farewell gifts Snoopy and Peanuts fans of every age Every KnotsNCo piece is handmade, so each bouquet has its own charm. Order online and gift something truly personal.",
    tags: [
      "anniversary gift",
      "birthday gift",
      "bouquet",
      "crochet bouquet",
      "gift bouquet",
      "gifts for her",
      "handmade gift",
      "plushie bouquet",
      "snoopy"
    ],
    createdAt: "2026-12-09T11:25:29Z",
    publishedAt: "2026-12-09T11:37:12Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502152364095",
    shopifyId: "gid://shopify/Product/8502152364095",
    variantId: "gid://shopify/ProductVariant/44407795482687",
    handle: "plushies-crochet-batman-stick-pack-of-2",
    name: "Crochet Batman Stick",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 249,
    originalPrice: 310,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tD1paCCA_CY01LTFL4D_2026-09-29_2.jpg?v=1795593304",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tD1paCCA_CY01LTFL4D_2026-09-29_2.jpg?v=1795593304",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tD1paCCA_TW9RDAGJZ8_2026-09-29_1.jpg?v=1793949995"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "A Crochet Batman Stick is a fun and handcrafted decorative piece featuring a cute Batman-inspired crochet figure attached to a sturdy stick. Made with soft yarn and detailed stitching, it adds a playful touch to kids\u2019 rooms, gift hampers, themed bouquets, or party decor. Lightweight and durable, this handmade stick is perfect for superhero fans and makes a unique, creative alternative to traditional toys or decorations.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-11-06T07:26:31Z",
    publishedAt: "2026-11-06T07:26:32Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502152265791",
    shopifyId: "gid://shopify/Product/8502152265791",
    variantId: "gid://shopify/ProductVariant/44407793057855",
    handle: "flowers-cocoa-garden-bouquet",
    name: "Cocoa Garden Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3400,
    originalPrice: 4250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_2KtEoVn9_1791261176870_occ6tydaiph2a1x.jpg?v=1793949993",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_2KtEoVn9_1791261176870_occ6tydaiph2a1x.jpg?v=1793949993",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_2KtEoVn9_1791261177016_epo786uxxg2qbu2.jpg?v=1793949993",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/qWuQJJMz_TQZC8CEQOV_2026-09-29_1.jpg?v=1793949992"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A beautifully handcrafted bouquet featuring rich brown blooms, soft cream flowers, delicate white petals, and earthy-toned fillers. The warm neutral colour palette gives this bouquet a cozy, elegant, and sophisticated look, making it a timeless keepsake. \u{1F90E}\u{1F33C}\u2728Perfect for: Birthdays, anniversaries, friendship gifts, thank-you gifts, home decor, special occasions & thoughtful gifting.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:29Z",
    publishedAt: "2026-11-06T07:26:30Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502152167487",
    shopifyId: "gid://shopify/Product/8502152167487",
    variantId: "gid://shopify/ProductVariant/44407790633023",
    handle: "flowers-i-love-you-bouquet",
    name: "I Love You Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 600,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/m3j8854i_1SUXUYUZHM_2026-09-29_1.jpg?v=1793949990",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/m3j8854i_1SUXUYUZHM_2026-09-29_1.jpg?v=1793949990",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_GuyjSJzg_1791261176350_ronbdca62za4su1.jpg?v=1793949990",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_GuyjSJzg_1791261176408_csi0np6zgf9fow0.jpg?v=1793949990"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "An \u201CI Love You\u201D bouquet is a romantic arrangement of flowers thoughtfully styled to express deep affection and emotion. Designed to convey love and warmth, it combines beautiful blooms and elegant presentation, making it a heartfelt gift for special moments and meaningful celebrations.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:26Z",
    publishedAt: "2026-11-06T07:26:27Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502152134719",
    shopifyId: "gid://shopify/Product/8502152134719",
    variantId: "gid://shopify/ProductVariant/44407790600255",
    handle: "plushies-bunny-with-empty-ears",
    name: "Bunny With Empty Ears",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1900,
    originalPrice: 2400,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NwW_xS1J_K83GBZOD00_2026-09-29_1.jpg?v=1793949989",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NwW_xS1J_K83GBZOD00_2026-09-29_1.jpg?v=1793949989"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Meet our adorable Bunny Plushies, crafted with soft and cozy plushie yarn for the perfect cuddly feel. Featuring cute empty-ear designs and available in Pink, White, and Brown, these bunnies are simple, playful, and irresistibly charming.Their soft texture and minimal design make them a lovely addition to any plushie collection or a sweet gift for someone special. \u{1F430}\u2728Available Colours: Pink | White | BrownPerfect for: Gifting, room decor, birthdays, cute surprises, plushie collections & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:26:25Z",
    publishedAt: "2026-11-06T07:26:26Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502152069183",
    shopifyId: "gid://shopify/Product/8502152069183",
    variantId: "gid://shopify/ProductVariant/44407788470335",
    handle: "flowers-spiderman-tulips-bouquet",
    name: "Spiderman Tulips Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/OS4GGVc_JSP0CZ04ZG_2026-09-29_1.jpg?v=1793949988",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/OS4GGVc_JSP0CZ04ZG_2026-09-29_1.jpg?v=1793949988",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_E9M0iY2n_1791261156696_76y6lrsvjaf0n2k.jpg?v=1793949988"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "\u2022 Premium Quality: The Spiderman Tulips Bouquet Is Handcrafted From Crochet Yarn, Offering A Richly Textured, Artisanal Finish That Captures The Spirit Of The Beloved Superhero Theme.\u2022 Product Design: Rendered In Vibrant Multicolor Yarn, This Bouquet Features Tulip Forms Inspired By The Iconic Spiderman Aesthetic, Making It A Striking Decorative And Collectible Piece.\u2022 User Experience: As A Crochet Creation, This Bouquet Never Wilts Or Fades, Requiring No Water Or Upkeep While Remaining As Vivid And Charming As The Day It Was Made.\u2022 Versatile Occasion: Ideal For Gifting At Birthdays, Themed Celebrations, Or As A Playful Accent For Home Shelves, Kids' Rooms, And Desk Displays.\u2022 Quality Assurance: Carefully Handmade By Knotsnco In India, Each Bouquet Is Crafted With Consistent Attention To Detail, Ensuring A Polished Finish On Every Piece.\u2022 Ideal For: A Thoughtful And One-Of-A-Kind Gift For Spiderman Fans, Superhero Enthusiasts, And Anyone Who Appreciates Handmade, Character-Themed D\xE9cor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:24Z",
    publishedAt: "2026-11-06T07:26:25Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502152036415",
    shopifyId: "gid://shopify/Product/8502152036415",
    variantId: "gid://shopify/ProductVariant/44407788437567",
    handle: "flowers-lotus",
    name: "Lotus gajra",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 789,
    originalPrice: 990,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Zos29PcI_FZLLA1LQG7_2026-09-29_1.jpg?v=1793949986",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Zos29PcI_FZLLA1LQG7_2026-09-29_1.jpg?v=1793949986"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Experience why over 6,000 happy customers have fallen in love with our Lotus Gajra! Perfectly handcrafted with delicate lotus flowers, this 6-inch hair accessory adds an instant touch of elegance to any hairstyle. Whether it\u2019s festivals, weddings, or traditional occasions, the Lotus Gajra brings a flawless floral charm to every look.\u2728 What makes it special:Size & Fit: 6 inches, ideal for buns, braids, or half-up stylesAttachment: Comes with a sturdy crocodile clip at the back for easy, secure wearVersatile: Complements traditional outfits, festive looks, or even modern fusion stylesHandcrafted: Each gajra is made with care for long-lasting beauty and eleganceProven Favorite: Best-seller with over 6,000 sold \u2014 a crowd favoriteWhy you\u2019ll love it:The Lotus Gajra isn\u2019t just a hair accessory \u2014 it\u2019s a statement of grace, tradition, and effortless style. Add it to your collection, and watch it transform your hairstyle into a showstopper.\u2022 Size & Fit: 6 inches, ideal for buns, braids, or half-up styles\u2022 Attachment: Comes with a sturdy crocodile clip at the back for easy, secure wear\u2022 Versatile: Complements traditional outfits, festive looks, or even modern fusion styles\u2022 Handcrafted: Each gajra is made with care for long-lasting beauty and elegance\u2022 Proven Favorite: Best-seller with over 6,000 sold \u2014 a crowd favorite",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:26:23Z",
    publishedAt: "2026-11-06T07:26:24Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8502152003647",
    shopifyId: "gid://shopify/Product/8502152003647",
    variantId: "gid://shopify/ProductVariant/44407786045503",
    handle: "flowers-dhoop-x-pyaar",
    name: "Dhoop X Pyaar",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1700,
    originalPrice: 2150,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/uPnAbCgR_ZNOCEXXJ0I_2026-09-29_1.jpg?v=1793949986",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/uPnAbCgR_ZNOCEXXJ0I_2026-09-29_1.jpg?v=1793949986"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "One sunflower, one leaf and one heart stick: a small bouquet with a big feeling. Sunshine and love in one handmade gift.Crocheted by hand by our grandmother artisans in Surat, so it stays pretty forever. Lovely for birthdays, anniversaries and little surprises.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:22Z",
    publishedAt: "2026-11-06T07:26:22Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151938111",
    shopifyId: "gid://shopify/Product/8502151938111",
    variantId: "gid://shopify/ProductVariant/44407786012735",
    handle: "flowers-fairy-tale",
    name: "Fairy Tale",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1849,
    originalPrice: 2300,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_mb20D9Vv_1791261169288_vbyiu4u5m7uzf89.jpg?v=1793949984",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_mb20D9Vv_1791261169288_vbyiu4u5m7uzf89.jpg?v=1793949984",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_mb20D9Vv_1791261169896_612m24y7psl8rjb.jpg?v=1793949984",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dqLz5OAD_N0SRPL3N2X_2026-09-29_1.jpg?v=1793949984"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Crochet lilies bundled into a bouquet that never wilts. Soft, graceful and handmade, petal by petal.Crocheted by our grandmother artisans in Surat. A keepsake for special moments or a statement piece for your home.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:20Z",
    publishedAt: "2026-11-06T07:26:21Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151774271",
    shopifyId: "gid://shopify/Product/8502151774271",
    variantId: "gid://shopify/ProductVariant/44407781457983",
    handle: "plushies-ganesh-ji-plushie",
    name: "Ganesh Ji Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iENScI4o_GKRN0HKOBX_2026-09-29_1.jpg?v=1793949980",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iENScI4o_GKRN0HKOBX_2026-09-29_1.jpg?v=1793949980",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iENScI4o_RGS66FIEW3_2026-09-29_2.jpg?v=1793949980",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iENScI4o_Y05GVAVAXR_2026-09-29_3.jpg?v=1793949980",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iENScI4o_JQMO4AMY1F_2026-09-29_4.jpg?v=1793949980"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Bring home blessings, warmth, and a whole lot of cuteness with our Ganesh Ji Plushie. Handcrafted with love and designed with soft details, this adorable companion is more than just a plush \u2014 it\u2019s a little symbol of wisdom, positivity, and new beginnings. Perfect for your desk, room decor, gifting, or simply keeping close for comfort, Ganesh Ji adds a peaceful touch wherever he sits. \u2728\u{1F64F}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:26:16Z",
    publishedAt: "2026-11-06T07:26:17Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502151675967",
    shopifyId: "gid://shopify/Product/8502151675967",
    variantId: "gid://shopify/ProductVariant/44407779033151",
    handle: "flowers-tiger-lily-red",
    name: "Tiger Lily Red",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/eMamkDMz_9EB04Z5X42_2026-09-29_2.jpg?v=1793949977",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/eMamkDMz_9EB04Z5X42_2026-09-29_2.jpg?v=1793949977",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/eMamkDMz_C7Z725OR7X_2026-09-29_1.jpg?v=1793949977"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Add a bold and elegant touch to your floral collection with our Handcrafted Burgundy Lily Crochet. Featuring beautifully layered burgundy petals, delicate white stamens, a yellow centre, and a slender green stem with a crochet leaf, this 12-inch lily makes a stunning statement. \u2728\u{1F33F}Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh flowers.Size: 12 InchesColour: BurgundyPerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:26:14Z",
    publishedAt: "2026-11-06T07:26:15Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502151643199",
    shopifyId: "gid://shopify/Product/8502151643199",
    variantId: "gid://shopify/ProductVariant/44407779000383",
    handle: "keychains-the-little-ducking-blooms",
    name: "The Little Ducking Blooms",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 5e3,
    originalPrice: 6250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_StYqY7fM_1791261170181_vqb2haavfoqk4mx.jpg?v=1793949976",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_StYqY7fM_1791261170181_vqb2haavfoqk4mx.jpg?v=1793949976",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_StYqY7fM_1791261170750_x5i75m4n11y0hck.jpg?v=1793949976",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6ZdFK_sJ_1BEUJDT5GT_2026-09-29_1.jpg?v=1793949976"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring extra cuteness to every celebration with our Big Duck Crochet Bouquet, featuring three adorable mini crochet ducks beautifully arranged with soft floral and leafy details. Each duck is carefully handcrafted to add a playful and unique touch to this statement bouquet.Designed as a charming alternative to traditional flower bouquets, this arrangement combines cute character details with elegant floral elements, creating a memorable gift that can be cherished for years. \u{1F49B}\u2728Perfect for: Birthdays, friendship gifts, kids\u2019 gifting, cute surprises, anniversaries, gift hampers & special occasions.\u2022 Feature: Bring extra cuteness to every celebration with our Big Duck Crochet Bouquet, featuring three adorable mini crochet ducks beautifully arranged with soft floral and leafy details. Each duck is carefully handcrafted to add a playful and unique touch to this statement bouquet.\u2022 Feature: Designed as a charming alternative to traditional flower bouquets, this arrangement combines cute character details with elegant floral elements, creating a memorable gift that can be cherished for years. \u{1F49B}\u2728\u2022 Perfect For: Birthdays, friendship gifts, kids\u2019 gifting, cute surprises, anniversaries, gift hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-11-06T07:26:12Z",
    publishedAt: "2026-11-06T07:26:13Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151577663",
    shopifyId: "gid://shopify/Product/8502151577663",
    variantId: "gid://shopify/ProductVariant/44407776608319",
    handle: "flowers-double-shaded-rose-pink",
    name: "Double Shaded Rose Pink",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 750,
    originalPrice: 940,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/no61bZBr_80I9GFIGE6_2026-09-29_1.jpg?v=1793949974",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/no61bZBr_80I9GFIGE6_2026-09-29_1.jpg?v=1793949974",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/no61bZBr_98I2YDEPI7_2026-09-29_2.jpg?v=1793949974"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a soft and romantic touch to your space with our Handcrafted Double Pink Shaded Rose Pot Crochet. Featuring two beautifully layered roses with a delicate pink-and-white shaded effect, paired with crochet greenery and a charming pot, this piece brings an elegant and dreamy floral touch to any setting. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a lovely everlasting decor piece and thoughtful gift.Size: 7.2 InchesColour: Pink & WhitePerfect for: Desk decor, room decor, office spaces, bedside tables, gifting, birthdays, anniversaries, hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:26:11Z",
    publishedAt: "2026-11-06T07:26:12Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8502151544895",
    shopifyId: "gid://shopify/Product/8502151544895",
    variantId: "gid://shopify/ProductVariant/44407776575551",
    handle: "flowers-purple-pastels",
    name: "Purple Pastels",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3e3,
    originalPrice: 3750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rpW25zOz_H1KS3WCGWV_2026-09-29_1.jpg?v=1793949974",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rpW25zOz_H1KS3WCGWV_2026-09-29_1.jpg?v=1793949974",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rpW25zOz_BDPD62Q81Q_2026-09-29_2.jpg?v=1793949974"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "\u2022 Material &Amp; Finish: Purple Pastels Is Handcrafted From Soft Crochet Yarn, Offering A Delicate, Textured Finish That Brings Warmth And Artisanal Character To Any Space.\u2022 Aesthetic Appeal: Its Soft Purple Color Palette Lends A Calm, Elegant, And Whimsical Aesthetic, Making It A Refined Decorative Accent For Shelves, Desks, Or Room Displays.\u2022 Ergonomics &Amp; Usability: Lightweight And Easy To Style, This Crochet Piece Works Beautifully As A Standalone Decor Accent Or As Part Of A Curated Pastel-Themed Arrangement.\u2022 Versatile Occasion: A Thoughtful Gift For Birthdays, Housewarmings, And Festive Occasions, As Well As A Charming Everyday Decorative Accessory For The Home.\u2022 Durable Construction: Made With Quality Crochet Yarn By Skilled Artisans, Purple Pastels Is Designed To Hold Its Shape And Color, Ensuring Lasting Decorative Appeal.\u2022 Ideal For: Well-Suited For Lovers Of Pastel Aesthetics, Handcrafted Decor Enthusiasts, And Anyone Seeking A Unique And Meaningful Gift With An Artisanal Touch.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:10Z",
    publishedAt: "2026-11-06T07:26:11Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151479359",
    shopifyId: "gid://shopify/Product/8502151479359",
    variantId: "gid://shopify/ProductVariant/44407774183487",
    handle: "plushies-krishna-ji-plushie",
    name: "Krishna Ji Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_fLAKhzq1_1791261169367_25nhtl4gpyi7o72.jpg?v=1793949972",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_fLAKhzq1_1791261169367_25nhtl4gpyi7o72.jpg?v=1793949972",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_fLAKhzq1_1791261168162_hus18rw4jbs3gip.jpg?v=1793949973",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pw0vGnR9_L1PFHYAK4Q_2026-09-29_1.jpg?v=1793949972"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Celebrate love, joy, and divine charm with this beautifully crafted Krishna plushie. Made with ultra-soft premium fabric and fluffy cotton filling, this adorable plush captures the playful and peaceful spirit of Krishna Ji in a cuddly, heartwarming design. From the iconic peacock feather to the sweet smile and colorful attire, every detail is thoughtfully designed to spread happiness and positivity.Perfect for kids, devotees, collectors, or gifting on special occasions, this plushie brings a touch of spirituality and comfort wherever it goes. Whether displayed in a room, prayer space, nursery, or office desk, it adds warmth, charm, and devotional beauty to any setting.Features:Super-soft and skin-friendly plush materialPremium cotton filling for a cozy feelAdorable Krishna Ji-inspired detailingIdeal for gifting, decor, and spiritual collectionLightweight, durable, and easy to carrySafe and suitable for all age groupsThis Krishna Ji plushie is a delightful blend of devotion and comfort \u2014 a lovable companion that spreads peace, positivity, and joy with every hug.\u2022 Super: soft and skin-friendly plush material\u2022 Feature: Premium cotton filling for a cozy feel\u2022 Adorable Krishna Ji: inspired detailing\u2022 Feature: Ideal for gifting, decor, and spiritual collection\u2022 Feature: Lightweight, durable, and easy to carry\u2022 Feature: Safe and suitable for all age groups",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:26:08Z",
    publishedAt: "2026-11-06T07:26:09Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502151446591",
    shopifyId: "gid://shopify/Product/8502151446591",
    variantId: "gid://shopify/ProductVariant/44407774150719",
    handle: "flowers-dhoop",
    name: "Dhoop",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1600,
    originalPrice: 2e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6ZtPxjtd_6IH9BOC0ZA_2026-09-29_1.jpg?v=1793949971",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6ZtPxjtd_6IH9BOC0ZA_2026-09-29_1.jpg?v=1793949971",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6ZtPxjtd_Z0EHCK8VVA_2026-09-29_2.jpg?v=1793949972"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Two extra-large crochet sunflowers, one leaf and one filler, bundled into a bouquet that brings sunshine without the wilting.Crocheted by hand by our grandmother artisans in Surat, so it's a gift that lasts long after the day it's given. Perfect for birthdays, anniversaries and just-because moments.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:07Z",
    publishedAt: "2026-11-06T07:26:08Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151381055",
    shopifyId: "gid://shopify/Product/8502151381055",
    variantId: "gid://shopify/ProductVariant/44407771758655",
    handle: "flowers-mini-crochet-tulip-valley",
    name: "Mini Crochet Tulip Valley",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1449,
    originalPrice: 1800,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_refTGTSD_1791261172997_ip1i5z5roefp22w.jpg?v=1793949970",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_refTGTSD_1791261172997_ip1i5z5roefp22w.jpg?v=1793949970",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_refTGTSD_1791261173332_x7j3q1uwxoibhyu.jpg?v=1793949970",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/av70fnAt_ME3Z18OYUI_2026-09-29_1.jpg?v=1793949969"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A mini valley of crochet tulips that stays fresh forever. Each tulip is shaped by hand, petal and stem, for a bouquet that never wilts.Crocheted by our grandmother artisans in Surat. A thoughtful gift or a cheerful decor piece.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:06Z",
    publishedAt: "2026-11-06T07:26:07Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151315519",
    shopifyId: "gid://shopify/Product/8502151315519",
    variantId: "gid://shopify/ProductVariant/44407769366591",
    handle: "home-decor-mini-sunshine",
    name: "Mini Sunshine",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 700,
    originalPrice: 880,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/7_wcnsSf_7J53U5QWM0_2026-09-29_1.jpg?v=1793949968",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/7_wcnsSf_7J53U5QWM0_2026-09-29_1.jpg?v=1793949968"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "\u2022 Premium Quality: The Mini Sunshine Is A Handcrafted Crochet Piece Made From Soft Yarn, Reflecting The Artisanal Quality And Attention To Detail That Defines The Knotsnco Brand.\u2022 Product Design: True To Its Name, This Cheerful Multicolor Piece Is Designed To Evoke Warmth And Brightness, Making It A Delightful Accent For Any Setting.\u2022 User Experience: Lightweight And Compact, The Mini Sunshine Is Easy To Display, Wear, Or Attach As A Decorative Accent, Offering Everyday Charm With Minimal Fuss.\u2022 Versatile Occasion: Suited For Use As A Personal Accessory Or A Decorative Keepsake, It Transitions Effortlessly Between Everyday Styling And Gifting Occasions.\u2022 Quality Assurance: Handcrafted In India By Skilled Artisans, Each Piece Reflects Careful Construction And The Enduring Quality Associated With Traditional Crochet Techniques.\u2022 Ideal For: An Ideal Gifting Choice For Birthdays, Celebrations, Or As A Thoughtful Token, The Mini Sunshine Is A Small But Meaningful Expression Of Handmade Care.",
    tags: [
      "gift",
      "handmade",
      "knotsnco-collection-home-decor"
    ],
    createdAt: "2026-11-06T07:26:04Z",
    publishedAt: "2026-11-06T07:26:05Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151282751",
    shopifyId: "gid://shopify/Product/8502151282751",
    variantId: "gid://shopify/ProductVariant/44407769333823",
    handle: "flowers-rose-blue",
    name: "Rose Blue",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/YJwhg_wC_3EU2P7UZJM_2026-09-29_2.jpg?v=1793949967",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/YJwhg_wC_3EU2P7UZJM_2026-09-29_2.jpg?v=1793949967",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/YJwhg_wC_4VYEOCHIH5_2026-09-29_1.jpg?v=1793949967"
    ],
    colorSwatches: [
      "#F472B6",
      "#BAE6FD"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a beautiful and elegant touch to your floral collection with our Handcrafted Blue Rose Crochet. Featuring beautifully layered petals in a rich blue shade, this 10-inch rose brings a unique and eye-catching charm to any bouquet or space. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh roses.Size: 10 InchesColour: BluePerfect for: Bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:26:03Z",
    publishedAt: "2026-11-06T07:26:04Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502151217215",
    shopifyId: "gid://shopify/Product/8502151217215",
    variantId: "gid://shopify/ProductVariant/44407766941759",
    handle: "flowers-blue-fantasy",
    name: "Blue Fantasy",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2399,
    originalPrice: 3e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ljxxYKp3_NN2M40H1DQ_2026-09-29_1.jpg?v=1793949965",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ljxxYKp3_NN2M40H1DQ_2026-09-29_1.jpg?v=1793949965",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ljxxYKp3_KCZSD27ZWV_2026-09-29_2.jpg?v=1793949965"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Blue Fantasy is a graceful handcrafted crochet bouquet designed in soothing shades of blue, paired with delicate filler flowers and soft green leaf accents. Elegant and calming, this arrangement captures the dreamy charm of fresh blooms while offering the durability of crochet craftsmanship.Unlike real flower bouquets, Blue Fantasy is long-lasting, low-maintenance, and more budget-friendly, making it a beautiful and practical choice for gifting or decor. Timeless, sustainable, and lovingly handmade, this bouquet adds a serene touch of beauty to any space. \u{1F499}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:26:01Z",
    publishedAt: "2026-11-06T07:26:02Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502151151679",
    shopifyId: "gid://shopify/Product/8502151151679",
    variantId: "gid://shopify/ProductVariant/44407766777919",
    handle: "bags-boho-crochet-tote",
    name: "Boho Crochet Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1980,
    originalPrice: 2500,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/y5VysGLq_BUNCQEUL8P_2026-09-29_1.jpg?v=1793949964",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/y5VysGLq_BUNCQEUL8P_2026-09-29_1.jpg?v=1793949964",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_yiCPfsDZ_1791261172735_yvjddxod8j2424c.jpg?v=1793949964",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_yiCPfsDZ_1791261172806_kcvyjo5yxa44ida.jpg?v=1793949964"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Handmade Crochet Patchwork Beach Tote Bag | Boho Granny Square Shoulder BagBring effortless coastal charm to your everyday style with this handmade crochet patchwork beach tote bag, carefully crafted from individually crocheted granny squares. Featuring a beautiful mix of cream, turquoise, brown, and soft blue tones, this one-of-a-kind tote blends vintage-inspired patchwork with modern boho aesthetics, making it the perfect companion for beach days, vacations, markets, and casual outings.Every square is crocheted and joined by hand, making each bag truly unique. With over 21 hours of meticulous craftsmanship, this tote is more than just a bag\u2014it\u2019s a wearable piece of handmade art.Product DetailsMaterial: Premium crochet yarnTechnique: Handcrafted crochet patchwork (Granny Square)Style: Boho \u2022 Beach \u2022 Cottagecore \u2022 Vintage InspiredDimensions:Total Height (including handle): 14 inchesWidth: 8 inchesClosure: Open-top designLightweight, reusable, and comfortable to carryHandmade with love over 21+ hoursPerfect ForBeach vacationsSummer outingsEveryday essentialsFestivalsBoho fashion loversThoughtful handmade giftsWhy You\u2019ll Love It\u2714 100% Handmade Crochet Patchwork Design\u2714 Unique Granny Square Pattern \u2013 No Two Bags Are Exactly Alike\u2714 Lightweight Yet Durable Construction\u2714 Eco-Friendly Alternative to Plastic Bags\u2714 Timeless Bohemian Aesthetic\u2714 Artisan Crafted with 21+ Hours of Skilled HandworkEach stitch reflects patience, creativity, and craftsmanship, making this tote a meaningful addition to your wardrobe or a memorable gift for someone who appreciates slow fashion and handmade quality.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-11-06T07:26:00Z",
    publishedAt: "2026-11-06T07:26:01Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8502151118911",
    shopifyId: "gid://shopify/Product/8502151118911",
    variantId: "gid://shopify/ProductVariant/44407766614079",
    handle: "flowers-vintage-bouquet",
    name: "Vintage Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2100,
    originalPrice: 2650,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_IuAfm4ue_1791261142200_by4m5evbj891wo0.jpg?v=1793949963",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_IuAfm4ue_1791261142200_by4m5evbj891wo0.jpg?v=1793949963",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_IuAfm4ue_1791261143316_0nbt5mc3dchd1qb.jpg?v=1793949963",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KOyc5x9r_5DT6CXUX30_2026-09-29_1.jpg?v=1793949963"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Product Name: Vintage BouquetCategory \u2013 Crochet BouquetMaterial(s): yarnDimensions / Size:Color / Design / Variant:Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201DIdeal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.Why It\u2019s Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.Features / HighlightsHandmade & handcraftedDurable & long-lastingEco-friendly materialsGift-ready packaging (if applicable)Unique / personalized design options\u2022 Product Name: Vintage Bouquet\u2022 Feature: Category \u2013 Crochet Bouquet\u2022 Material(S): yarn\u2022 Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201D\u2022 Ideal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.\u2022 Why It\u2019S Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.\u2022 Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:59Z",
    publishedAt: "2026-11-06T07:26:00Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150987839",
    shopifyId: "gid://shopify/Product/8502150987839",
    variantId: "gid://shopify/ProductVariant/44407766515775",
    handle: "flowers-mini-berry-bloom-bouquet",
    name: "Mini Berry Bloom Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 560,
    originalPrice: 700,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/TuvQnXb6_JU0DABIV8Z_2026-09-29_1.jpg?v=1793949959",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/TuvQnXb6_JU0DABIV8Z_2026-09-29_1.jpg?v=1793949959",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/TuvQnXb6_P9V9OPDC6O_2026-09-29_2.jpg?v=1793949960"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A sweet and playful little arrangement featuring handcrafted pink crochet berries, delicate floral accents, soft green leaves, and a beautiful pastel pink wrap finished with a sheer ribbon bow.With its soft colours and adorable berry-inspired design, this mini bouquet is perfect for anyone who loves cute, aesthetic, and unique handmade gifts. It\u2019s a charming everlasting keepsake that can be enjoyed long after the special moment. \u{1F497}\u{1F353}\u2728Perfect for: Birthdays, friendship gifts, anniversaries, cute surprises, mini hampers, desk decor & special occasions.\u2022 Feature: A sweet and playful little arrangement featuring handcrafted pink crochet berries, delicate floral accents, soft green leaves, and a beautiful pastel pink wrap finished with a sheer ribbon bow.\u2022 With Its Soft Colours And Adorable Berry: inspired design, this mini bouquet is perfect for anyone who loves cute, aesthetic, and unique handmade gifts. It\u2019s a charming everlasting keepsake that can be enjoyed long after the special moment. \u{1F497}\u{1F353}\u2728\u2022 Perfect For: Birthdays, friendship gifts, anniversaries, cute surprises, mini hampers, desk decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:56Z",
    publishedAt: "2026-11-06T07:25:57Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150955071",
    shopifyId: "gid://shopify/Product/8502150955071",
    variantId: "gid://shopify/ProductVariant/44407766483007",
    handle: "home-decor-daisy-photo-frame",
    name: "Daisy Photo Frame",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 899,
    originalPrice: 1100,
    discount: "18% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KMUelaj3_KIE5KHM2QC_2026-09-29_1.jpg?v=1793949958",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KMUelaj3_KIE5KHM2QC_2026-09-29_1.jpg?v=1793949958",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_M_rmaKb8_1791261160879_mlcbe4275ouef0k.jpg?v=1793949959",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_M_rmaKb8_1791261161367_3l1fadt9h6dsudo.jpg?v=1793949958"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u2022 Material & Finish: The Daisy Photo Frame Is Handcrafted From Crochet Yarn, Lending It A Warm, Artisanal Texture That Sets It Apart From Conventional Photo Frames.\u2022 Aesthetic Appeal: Featuring A Charming Daisy Motif Rendered In Multicolor Yarn, This Frame Adds A Whimsical And Cheerful Accent To Any Shelf, Desk, Or Wall Display.\u2022 Ergonomics & Usability: Designed For Easy Placement On A Desk Or Tabletop, It Offers A Ready-To-Display Solution That Requires No Additional Tools Or Fixtures.\u2022 Versatile Occasion: Equally Suited To Home D\xE9cor And Gifting, This Frame Makes A Heartfelt And Unique Present For Birthdays, Housewarmings, And Festive Celebrations.\u2022 Durable Construction: Crafted With Attention To Detail By Knotsnco, Each Frame Is Made To Hold Its Shape And Color, Ensuring A Lasting Decorative Keepsake.\u2022 Home Essential: A Beautifully Handmade Piece That Brings Personality And Warmth To Any Living Space, Making It An Ideal Addition To A Curated Home D\xE9cor Collection.",
    tags: [
      "gift",
      "handmade",
      "knotsnco-collection-home-decor"
    ],
    createdAt: "2026-11-06T07:25:54Z",
    publishedAt: "2026-11-06T07:25:55Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8502150922303",
    shopifyId: "gid://shopify/Product/8502150922303",
    variantId: "gid://shopify/ProductVariant/44407766450239",
    handle: "flowers-jasmine-filler",
    name: "Jasmine Filler",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 420,
    originalPrice: 530,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/59V63klV_KURX3MJJY4_2026-09-29_1.jpg?v=1793949957",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/59V63klV_KURX3MJJY4_2026-09-29_1.jpg?v=1793949957",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_NSygYxoY_1791261170166_gbgbwmzf92k8vxt.jpg?v=1793949957",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_NSygYxoY_1791261170943_9qne7ziai8imhpr.jpg?v=1793949957"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Add a delicate and graceful touch to your bouquets with our Handcrafted Pink Jasmine Filler Crochet. Featuring clusters of soft pink jasmine-inspired blooms, detailed green leaves, and a natural-looking brown stem, this filler is designed to beautifully complement larger crochet flowers.Its layered floral design adds volume, texture, and a charming handmade feel to any arrangement, making it perfect for creating fuller and more personalised bouquets. \u{1F338}\u{1F497}Perfect for: Bouquet fillers, custom bouquets, gift hampers, floral arrangements, decor, birthdays, anniversaries & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:53Z",
    publishedAt: "2026-11-06T07:25:54Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502150889535",
    shopifyId: "gid://shopify/Product/8502150889535",
    variantId: "gid://shopify/ProductVariant/44407766417471",
    handle: "flowers-shaded-lily",
    name: "Shaded Lily",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/FvOSnmkX_LV93FQLLIQ_2026-09-29_1.jpg?v=1793949955",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/FvOSnmkX_LV93FQLLIQ_2026-09-29_1.jpg?v=1793949955",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_K50HeOmK_1791261167425_8a86dkiuxqat7n5.jpg?v=1793949956"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Add an elegant floral touch to your arrangements with our Handcrafted Pink & White Lily Stick Crochet. Featuring soft white petals with delicate pink detailing and a charming yellow centre, this beautifully crafted flower brings a graceful and sophisticated look to any bouquet.Carefully handmade with attention to detail and finished with a slender green stem, it makes a lovely everlasting alternative to fresh flowers and can be treasured for years. \u{1F338}\u2728Perfect for: Bouquets, custom hampers, birthdays, anniversaries, gifting, home decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:52Z",
    publishedAt: "2026-11-06T07:25:53Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502150856767",
    shopifyId: "gid://shopify/Product/8502150856767",
    variantId: "gid://shopify/ProductVariant/44407766384703",
    handle: "flowers-little-frost",
    name: "Little Frost",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2800,
    originalPrice: 3500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_QGMVe8pf_1791261166015_kyg8n5ms30ih211.jpg?v=1793949955",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_QGMVe8pf_1791261166015_kyg8n5ms30ih211.jpg?v=1793949955",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_QGMVe8pf_1791261166142_gasnrlm9i2g284o.jpg?v=1793949954",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/4Wx6Essj_SA95UZ6YXC_2026-09-29_1.jpg?v=1793949954"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "\u2022 Material &Amp; Finish: Little Frost Is Handcrafted From Soft Crochet Yarn, Delivering A Delicate, Textured Finish That Adds A Whimsical Charm To Any Space.\u2022 Aesthetic Appeal: Its Multicolor Design Brings A Playful And Artisanal Aesthetic, Making It A Distinctive Decorative Accent For Any Room Or Surface.\u2022 Ergonomics &Amp; Usability: Lightweight And Thoughtfully Sized, This Crochet Piece Is Easy To Style As A Standalone Accent Or As Part Of A Curated Decorative Arrangement.\u2022 Versatile Occasion: Well-Suited For Gifting On Birthdays, Housewarmings, Or Festive Occasions, As Well As For Everyday Decorative Use At Home.\u2022 Durable Construction: Crafted With Quality Crochet Yarn By Skilled Artisans, Little Frost Is Designed To Retain Its Shape And Colour Over Time.\u2022 Ideal For: A Charming Choice For Those Who Appreciate Handcrafted Decor, Thoughtful Gifts, Or Unique Accessory Pieces With An Artisanal Touch.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:50Z",
    publishedAt: "2026-11-06T07:25:51Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150823999",
    shopifyId: "gid://shopify/Product/8502150823999",
    variantId: "gid://shopify/ProductVariant/44407766351935",
    handle: "flowers-white-tulip",
    name: "White Tulip",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 460,
    originalPrice: 580,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3v9smZs4_QX8MP8JKUP_2026-09-29_1.jpg?v=1795589218",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3v9smZs4_QX8MP8JKUP_2026-09-29_1.jpg?v=1795589218"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "A timeless symbol of purity and elegance, our handcrafted White Crochet Tulip is made with love and attention to every detail. Featuring a beautifully textured white tulip bloom, a sturdy green stem, and a delicately crocheted leaf, it makes a charming gift or keepsake for any occasion.Unlike fresh flowers, this tulip stays beautiful forever \u2014a perfect little reminder of love, warmth, and special memories. \u{1F337}\u2728Perfect for: Gifting, bouquets, hampers, room decor, anniversaries, birthdays & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:49Z",
    publishedAt: "2026-11-06T07:25:50Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502150758463",
    shopifyId: "gid://shopify/Product/8502150758463",
    variantId: "gid://shopify/ProductVariant/44407766188095",
    handle: "flowers-purple-rainforest",
    name: "Purple Rainforest",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 4e3,
    originalPrice: 5e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/h5zrPsYU_S93EMM1446_2026-09-29_1.jpg?v=1793949951",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/h5zrPsYU_S93EMM1446_2026-09-29_1.jpg?v=1793949951",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/h5zrPsYU_NNFHOOEYTS_2026-09-29_2.jpg?v=1793949951"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "\u2022 Premium Quality: The Purple Rainforest Is A Handcrafted Crochet Flower Stem Crafted From Quality Crochet Yarn, Resulting In A Beautifully Textured And Lifelike Floral Accent.\u2022 Product Design: Rendered In A Rich, Deep Purple Hue, This Crochet Stem Brings A Bold Yet Elegant Botanical Aesthetic To Any Setting.\u2022 User Experience: Lightweight And Easy To Display, It Can Be Arranged Freely In A Vase, Bouquet, Or Decorative Vessel Without The Need For Water Or Maintenance.\u2022 Versatile Occasion: Ideal For Home Decor, Floral Displays, Gifting, Desk Styling, And Adding An Artisanal Touch To Living Or Creative Spaces.\u2022 Quality Assurance: Thoughtfully Handcrafted By Knotsnco In India, Each Stem Reflects Careful Attention To Detail And Artisanal Quality.\u2022 Ideal For: A Wonderful Gift Choice For Craft Enthusiasts, Decor Lovers, And Anyone Who Appreciates Unique, Everlasting Floral Accents.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:48Z",
    publishedAt: "2026-11-06T07:25:49Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150692927",
    shopifyId: "gid://shopify/Product/8502150692927",
    variantId: "gid://shopify/ProductVariant/44407766024255",
    handle: "flowers-mod-leaf",
    name: "Mod Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 800,
    originalPrice: 1e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NT27wzVl_KQBGEFJ15A_2026-09-29_1.jpg?v=1793949950",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NT27wzVl_KQBGEFJ15A_2026-09-29_1.jpg?v=1793949950"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Green",
    description: "Add a natural and elegant touch to your floral arrangements with our Handcrafted Green Bud Stick Crochet. Designed with a beautifully textured crochet bud and a matching green stem, this piece brings subtle colour, dimension, and a botanical feel to any bouquet.Its simple yet versatile design makes it perfect for pairing with crochet flowers and fillers, helping create a fuller and more balanced arrangement. \u{1F33F}\u2728Perfect for: Bouquet fillers, custom bouquets, floral arrangements, gift hampers, decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:46Z",
    publishedAt: "2026-11-06T07:25:47Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502150627391",
    shopifyId: "gid://shopify/Product/8502150627391",
    variantId: "gid://shopify/ProductVariant/44407765860415",
    handle: "plushies-naruto-plushie-anime",
    name: "Naruto Plushie Anime",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 2200,
    originalPrice: 2750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/QfVWqWi4_IMU2HXIRJL_2026-09-29_1.jpg?v=1793949949",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/QfVWqWi4_IMU2HXIRJL_2026-09-29_1.jpg?v=1793949949",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ENT_MdPg_1791261174515_ei98mid3jqpgi5a.jpg?v=1793949949",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ENT_MdPg_1791261174519_fsdhslh9r4ownd0.jpg?v=1793949949"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "For the anime fans who know exactly who this is \u2014 this Orange Ninja plushie is handmade stitch by stitch by our grandmother artisans. With his spiky yellow hair, whisker markings, and signature headband, he\u2019s the perfect pick for anyone who loves collecting anime-inspired keepsakes.Perfect for:\u{1F9E1} Anime fans and collectors\u{1F381} Gifting to someone who loves their favorite characters in a new form\u{1F4DA} Desk, shelf, or study-table decorBecause even the loudest heroes need something soft to come home to.\u2022 Feature: \u{1F9E1} Anime fans and collectors\u2022 Feature: \u{1F381} Gifting to someone who loves their favorite characters in a new form\u2022 \u{1F4DA} Desk, Shelf, Or Study: table decor",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:45Z",
    publishedAt: "2026-11-06T07:25:46Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502150529087",
    shopifyId: "gid://shopify/Product/8502150529087",
    variantId: "gid://shopify/ProductVariant/44407765532735",
    handle: "plushies-strawberry-crochet-plushie",
    name: "Strawberry Crochet Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1650,
    originalPrice: 2050,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_UB7yrod7_1791261158928_unj01ynx568tznr.jpg?v=1793949948",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_UB7yrod7_1791261158928_unj01ynx568tznr.jpg?v=1793949948",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_UB7yrod7_1791261159164_uj0l46ukcr2i1w2.jpg?v=1793949948",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Ywn41fFP_MJ0U3UQNEH_2026-09-29_1.jpg?v=1793949947"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a sweet and playful touch to your collection with our Handcrafted 10-Inch Strawberry Crochet Plushie. Made with soft, cozy yarn, this adorable strawberry-inspired plushie features a vibrant design and charming handmade details that make it irresistibly cute.Perfect for adding a fun pop of colour to your space or gifting to someone who loves cute and quirky plushies. \u{1F353}\u2728Size: 10 InchesPerfect for: Room decor, desk decor, gifting, birthdays, cute surprises & plushie collections.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:44Z",
    publishedAt: "2026-11-06T07:25:45Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502150332479",
    shopifyId: "gid://shopify/Product/8502150332479",
    variantId: "gid://shopify/ProductVariant/44407760683071",
    handle: "flowers-ocean-bloom-crochet-bouquet",
    name: "Ocean Bloom Crochet Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3500,
    originalPrice: 4400,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/N_12RzP-_1LS3MZ697B_2026-09-29_1.jpg?v=1793949942",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/N_12RzP-_1LS3MZ697B_2026-09-29_1.jpg?v=1793949942",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/N_12RzP-_3V0ELWOA9Y_2026-09-29_2.jpg?v=1793949942"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "A fresh and elegant Ocean Bloom Crochet Bouquet featuring beautiful shades of blue, soft white flowers, delicate blue fillers, leafy greenery, and a stunning statement bloom at the centre. The cool blue-and-white palette creates a calm, refreshing, and graceful floral arrangement. \u{1F499}\u{1F338}\u2728Wrapped in soft blue and white layers with a delicate mesh finish and accented with a charming pink-and-blue ribbon bow, this bouquet makes a beautiful everlasting keepsake.Perfect for: Birthdays, anniversaries, friendship gifts, thank-you gifts, special occasions, hampers, room decor & thoughtful gifting.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:39Z",
    publishedAt: "2026-11-06T07:25:40Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150234175",
    shopifyId: "gid://shopify/Product/8502150234175",
    variantId: "gid://shopify/ProductVariant/44407760584767",
    handle: "flowers-lavender-sunshine-lily-bouquet",
    name: "Lavender Sunshine Lily Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3100,
    originalPrice: 3900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/aElWZ6PM_Y5PZGQLMOU_2026-09-29_1.jpg?v=1793949941",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/aElWZ6PM_Y5PZGQLMOU_2026-09-29_1.jpg?v=1793949941",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/aElWZ6PM_3AG8PQ6YYK_2026-09-29_2.jpg?v=1793949941"
    ],
    colorSwatches: [
      "#F7BE44",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Bright, vibrant, and beautifully handcrafted, our Lavender Sunshine Lily Bouquet features stunning yellow and purple crochet lilies, delicate lavender blooms, textured green foliage, and charming floral details. The combination of warm yellow and rich purple creates a cheerful yet elegant statement. \u{1F33C}\u{1F49C}\u2728Wrapped in soft lavender and pink layers with a delicate mesh finish and flowing lavender ribbon, this bouquet makes a beautiful everlasting keepsake.Perfect for: Birthdays, anniversaries, friendship gifts, thank-you gifts, special occasions, hampers, room decor & thoughtful gifting.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:38Z",
    publishedAt: "2026-11-06T07:25:38Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150168639",
    shopifyId: "gid://shopify/Product/8502150168639",
    variantId: "gid://shopify/ProductVariant/44407758159935",
    handle: "flowers-red-velvet-bloom-bouquet",
    name: "Red Velvet Bloom Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3e3,
    originalPrice: 3750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Yg_esVLa_1791261145395_luv69399303tetl.jpg?v=1793949940",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Yg_esVLa_1791261145395_luv69399303tetl.jpg?v=1793949940",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sinT_V0y_2YJG487P9S_2026-09-29_1.jpg?v=1793949940"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "A stunning handcrafted crochet bouquet featuring rich red blooms, delicate white flowers, soft green foliage, and charming floral fillers. Wrapped in elegant red and white paper with layered ribbons and a decorative mesh bow, this bouquet creates a bold, romantic, and sophisticated look. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a thoughtful everlasting keepsake.Perfect for: Birthdays, anniversaries, romantic gifting, friendship gifts, special occasions, hampers & home decor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:36Z",
    publishedAt: "2026-11-06T07:25:37Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502150070335",
    shopifyId: "gid://shopify/Product/8502150070335",
    variantId: "gid://shopify/ProductVariant/44407758094399",
    handle: "flowers-spiderman-web",
    name: "Spiderman Web",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 479,
    originalPrice: 600,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/H49pbWET_R067ZOBQC1_2026-09-29_1.jpg?v=1793949938",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/H49pbWET_R067ZOBQC1_2026-09-29_1.jpg?v=1793949938"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Add a fun superhero-inspired touch to your collection with our Handcrafted Spider Web Crochet. Made with soft, durable yarn, this detailed web design brings a playful and eye-catching element to bouquets, gift hampers, room decor, or themed arrangements.Lightweight and easy to style, it\u2019s a unique handmade accent for anyone who loves superhero-inspired and quirky designs. \u{1F578}\uFE0F\u2728Perfect for: Themed bouquets, gift hampers, room decor, birthdays, kids\u2019 gifting, superhero lovers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:35Z",
    publishedAt: "2026-11-06T07:25:36Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502150037567",
    shopifyId: "gid://shopify/Product/8502150037567",
    variantId: "gid://shopify/ProductVariant/44407758061631",
    handle: "flowers-mini-red-rose-garden-bouquet",
    name: "Mini Red Rose Garden Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1e3,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DlhI_qXJ_1791261174851_7ircqgdvvz7aeb1.jpg?v=1793949938",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DlhI_qXJ_1791261174851_7ircqgdvvz7aeb1.jpg?v=1793949938",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_DlhI_qXJ_1791261175003_kd00cx2qr19tfk9.jpg?v=1793949938",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LvHg-m4A_MR0HQEIASR_2026-09-29_1.jpg?v=1793949937"
    ],
    colorSwatches: [
      "#641623",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "A little garden of red crochet roses, small in size and big on romance. A keepsake bouquet that never needs water.Handmade by our grandmother artisans in Surat. A sweet, budget-friendly alternative to fresh roses.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:34Z",
    publishedAt: "2026-11-06T07:25:34Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149939263",
    shopifyId: "gid://shopify/Product/8502149939263",
    variantId: "gid://shopify/ProductVariant/44407755636799",
    handle: "flowers-lemon-crush",
    name: "Lemon Crush",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1200,
    originalPrice: 1500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DW_b0VKa_8CEQK2W5WX_2026-09-29_1.jpg?v=1793949936",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DW_b0VKa_8CEQK2W5WX_2026-09-29_1.jpg?v=1793949936",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DW_b0VKa_EI67L5R3ZL_2026-09-29_2.jpg?v=1793949936"
    ],
    colorSwatches: [
      "#FFF2A3",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Soft Yellow",
    description: "A cheerful bouquet featuring bright yellow daisies, symbolizing happiness, warmth, and new beginnings. Handcrafted with soft crochet details, this bouquet adds a touch of sunshine to any space\u2014perfect for gifting, celebrating special moments, or simply spreading joy that lasts forever. \u{1F33C}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:32Z",
    publishedAt: "2026-11-06T07:25:33Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149775423",
    shopifyId: "gid://shopify/Product/8502149775423",
    variantId: "gid://shopify/ProductVariant/44407753146431",
    handle: "flowers-tiger-lily-white",
    name: "Tiger Lily White",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pueXeOLr_97YI3HXQF7_2026-09-29_2.jpg?v=1793949931",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pueXeOLr_97YI3HXQF7_2026-09-29_2.jpg?v=1793949931",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pueXeOLr_G8SOMUBCE3_2026-09-29_1.jpg?v=1793949932"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "Add a touch of timeless elegance to your floral collection with our Handcrafted White Lily Crochet. Featuring beautifully layered white petals with delicate floral detailing, a graceful green stem, and crochet leaves, this 12-inch lily makes a stunning statement. \u{1F33F}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh flowers.Size: 12 InchesColour: WhitePerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:28Z",
    publishedAt: "2026-11-06T07:25:29Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502149677119",
    shopifyId: "gid://shopify/Product/8502149677119",
    variantId: "gid://shopify/ProductVariant/44407750721599",
    handle: "flowers-pink-rainforest",
    name: "Pink Rainforest",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2600,
    originalPrice: 3250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_8iYw5SgN_1791261145922_gs4x812uvi0f7m1.jpg?v=1793949931",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_8iYw5SgN_1791261145922_gs4x812uvi0f7m1.jpg?v=1793949931",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_8iYw5SgN_1791261146327_yod47d6q7dc599z.jpg?v=1793949931",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Oo4XEkuL_6KTLMGVTUM_2026-09-29_1.jpg?v=1793949931"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "\u2022 Safe Materials: The Pink Rainforest Crochet Flower Stem Is Handcrafted From Soft Crochet Yarn By Knotsnco, Reflecting The Brand'S Artisan Commitment To Quality And Detail.\u2022 Stylish Design: Presented In A Soft And Romantic Pink Palette, This Artificial Flower Stem Evokes The Lush Beauty Of A Rainforest In A Charming, Handmade Form.\u2022 Play Experience: Unlike Fresh Flowers, This Crochet Stem Is Entirely Maintenance-Free And Retains Its Vibrant Pink Hue Indefinitely, Making It A Lasting Decorative Accent.\u2022 Versatile Occasion: Ideal For Home D\xE9cor, Floral Displays, And Gifting, This Stem Adds A Graceful And Handcrafted Flourish To Any Space Or Arrangement.\u2022 Ideal For: A Perfect Choice For D\xE9cor Enthusiasts, Gift-Givers, And Collectors Who Appreciate Handmade Botanical Art With A Soft, Feminine Appeal.\u2022 Lifestyle Essential: Handcrafted In India By Knotsnco, The Pink Rainforest Stem Is A Sustainable And Stylish Alternative To Conventional Artificial Floral D\xE9cor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:27Z",
    publishedAt: "2026-11-06T07:25:28Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149644351",
    shopifyId: "gid://shopify/Product/8502149644351",
    variantId: "gid://shopify/ProductVariant/44407750688831",
    handle: "plushies-duck-with-a-hat-plushie",
    name: "Duck With A Hat Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1e3,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_0jAFj3XU_1791261141145_py32jcotqnpqk3o.jpg?v=1793949930",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_0jAFj3XU_1791261141145_py32jcotqnpqk3o.jpg?v=1793949930",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_0jAFj3XU_1791261142064_1mfjthz406ay4od.jpg?v=1793949929",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/i-8FyBro_IESDIR6L0F_2026-09-29_1.jpg?v=1793949929"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "\u2022 Safe Materials: The Duck With A Hat Plushie Is Lovingly Handcrafted From Soft Crochet Yarn, Offering A Plush, Gentle Texture That Is Safe And Comforting To Hold Or Display.\u2022 Stylish Design: Featuring A Charming Duck Character Complete With A Miniature Hat, This Multicolor Crochet Plushie Blends Playful Personality With Skilled Artisanal Craftsmanship From Knotsnco.\u2022 Play Experience: Crafted For Both Companionship And Decorative Display, This Whimsical Plushie Adds A Touch Of Character And Warmth To Any Desk, Shelf, Or Living Space.\u2022 Versatile Occasion: Suited For Gifting, Collecting, And Home D\xE9cor, It Makes A Memorable And Heartfelt Present For Birthdays, Celebrations, And Everyday Gifting.\u2022 Quality Assurance: Proudly Made In India By Knotsnco, Every Plushie Is Individually Handcrafted With Careful Attention To Detail, Ensuring A Charming And Durable Finished Piece.\u2022 Ideal For: An Ideal Choice For Crochet Enthusiasts, Plushie Collectors, And Anyone Seeking A Uniquely Handmade Gift That Carries Both Personality And Artisanal Warmth.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:25Z",
    publishedAt: "2026-11-06T07:25:26Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502149578815",
    shopifyId: "gid://shopify/Product/8502149578815",
    variantId: "gid://shopify/ProductVariant/44407748296767",
    handle: "flowers-vangogh-had-a-hangover",
    name: "Vangogh Had A Hangover",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2300,
    originalPrice: 2900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vN9bY53y_ZNVVZYQCVF_2026-09-29_1.jpg?v=1793949928",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vN9bY53y_ZNVVZYQCVF_2026-09-29_1.jpg?v=1793949928",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vN9bY53y_K8K54EMPJR_2026-09-29_2.jpg?v=1793949928",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vN9bY53y_9EC467GA4V_2026-09-29_3.jpg?v=1793949928"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Product Name: Vangogh had a hangoverCategory \u2013 Crochet BouquetMaterial(s): yarnDimensions / Size:Color / Design / Variant:Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201DIdeal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.Why It\u2019s Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.Features / HighlightsHandmade & handcraftedDurable & long-lastingEco-friendly materialsGift-ready packaging (if applicable)Unique / personalized design options\u2022 Product Name: Vangogh had a hangover\u2022 Feature: Category \u2013 Crochet Bouquet\u2022 Material(S): yarn\u2022 Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201D\u2022 Ideal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.\u2022 Why It\u2019S Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.\u2022 Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.\u2022 Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:24Z",
    publishedAt: "2026-11-06T07:25:25Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149513279",
    shopifyId: "gid://shopify/Product/8502149513279",
    variantId: "gid://shopify/ProductVariant/44407748231231",
    handle: "home-decor-photo-frame-pink",
    name: "Photo Frame Pink",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 700,
    originalPrice: 880,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GSgGuPHC_LHUKIAXULR_2026-09-29_1.jpg?v=1793949926",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GSgGuPHC_LHUKIAXULR_2026-09-29_1.jpg?v=1793949926"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "\u2022 Material & Finish: The Photo Frame Pink Is Crafted From Soft Crochet Yarn, Lending It A Warm, Handmade Texture That Distinguishes It From Conventional Photo Frames.\u2022 Aesthetic Appeal: Presented In A Soft Pink Tone, This Crochet Photo Frame Adds A Romantic And Artisanal Accent To Any Desk Or Wall Display.\u2022 Ergonomics & Usability: Designed For Ease Of Use As A Home Or Desk Decor Piece, It Provides A Charming Way To Showcase A Cherished Photograph Or Memory.\u2022 Versatile Occasion: Equally Suited To Everyday Home Styling And Special Gifting Moments, It Makes A Heartfelt And Personal Present For Birthdays, Anniversaries, Or Housewarmings.\u2022 Durable Construction: Handcrafted In India By Skilled Artisans Under The Knotsnco Brand, Each Frame Reflects Careful Crochet Workmanship Built To Endure As A Lasting Keepsake.\u2022 Home Essential: The Photo Frame Pink Is A Sweet And Distinctive Addition To Any Living Space, Bringing Together Handmade Charm And Functional Decor In One Thoughtful Piece.",
    tags: [
      "gift",
      "handmade",
      "knotsnco-collection-home-decor"
    ],
    createdAt: "2026-11-06T07:25:23Z",
    publishedAt: "2026-11-06T07:25:24Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8502149447743",
    shopifyId: "gid://shopify/Product/8502149447743",
    variantId: "gid://shopify/ProductVariant/44407745839167",
    handle: "plushies-birthday-bear-plushie",
    name: "Birthday Bear Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1550,
    originalPrice: 1950,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xikgsXR6_5B4G6VHD2M_2026-09-29_1.jpg?v=1793949925",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xikgsXR6_5B4G6VHD2M_2026-09-29_1.jpg?v=1793949925",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5BBS2qO3_1791261155353_pn7ymqasewlxob9.jpg?v=1793949925",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5BBS2qO3_1791261155423_brkpfw7mev34bpw.jpg?v=1793949925"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "THIS PLUSHIE IS 15 INCHES",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:21Z",
    publishedAt: "2026-11-06T07:25:22Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502149382207",
    shopifyId: "gid://shopify/Product/8502149382207",
    variantId: "gid://shopify/ProductVariant/44407745773631",
    handle: "flowers-the-ice-plushie-bouquet",
    name: "The Ice Plushie Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 5e3,
    originalPrice: 6250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/v9Wlsw2m_50E5TBR1UK_2026-09-29_1.jpg?v=1793949923",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/v9Wlsw2m_50E5TBR1UK_2026-09-29_1.jpg?v=1793949923",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/v9Wlsw2m_XB04J7P6IF_2026-09-29_2.jpg?v=1793949924"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Make someone smile with our Handcrafted Blue Bunny Crochet Bouquet \u2014a charming arrangement featuring adorable crochet bunny accents, delicate white filler flowers, lush green details, and beautiful shades of blue.Wrapped in elegant pastel-blue and white packaging with a gingham accent, this bouquet combines cute, playful details with a soft and aesthetic look. Each element is thoughtfully arranged to create a unique gift that can be treasured long after the special occasion. \u{1F430}\u{1F499}\u{1F490}Perfect for: Birthdays, friendship gifts, baby showers, anniversaries, cute surprises, gift hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:20Z",
    publishedAt: "2026-11-06T07:25:21Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149316671",
    shopifyId: "gid://shopify/Product/8502149316671",
    variantId: "gid://shopify/ProductVariant/44407743381567",
    handle: "flowers-peachy-rainforest",
    name: "Peachy Rainforest",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2300,
    originalPrice: 2900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sKpDioRG_HQ8ZLYPIUD_2026-09-29_1.jpg?v=1793949922",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sKpDioRG_HQ8ZLYPIUD_2026-09-29_1.jpg?v=1793949922"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "\u2022 Safe Materials: The Peachy Rainforest Crochet Flower Stem Is Crafted From Soft Crochet Yarn By Knotsnco, Reflecting The Brand'S Commitment To Quality Handmade Artistry.\u2022 Stylish Design: Presented In A Lush Multicolor Palette Inspired By The Vibrancy Of A Rainforest, This Artificial Flower Stem Brings An Organic And Artistic Aesthetic To Any Display.\u2022 Play Experience: Unlike Fresh Flowers, This Crochet Stem Requires No Maintenance And Retains Its Charm Indefinitely, Making It A Lasting Addition To Any Floral Arrangement.\u2022 Versatile Occasion: Perfectly Suited For Home D\xE9cor, Floral Displays, And Gifting, This Piece Adds A Handcrafted Touch To Any Occasion Or Setting.\u2022 Ideal For: An Ideal Choice For D\xE9cor Enthusiasts, Gift-Givers, And Collectors Who Appreciate The Artistry Of Handmade Crochet Botanicals.\u2022 Lifestyle Essential: Handcrafted In India By Knotsnco, This Peachy Rainforest Stem Is A Thoughtful And Sustainable Alternative To Conventional Floral D\xE9cor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:19Z",
    publishedAt: "2026-11-06T07:25:20Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149218367",
    shopifyId: "gid://shopify/Product/8502149218367",
    variantId: "gid://shopify/ProductVariant/44407740956735",
    handle: "plushies-double-cherry-cushion-plushie",
    name: "Double Cherry Cushion Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 2500,
    originalPrice: 3150,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_vNWFfD0s_1791261176597_f94d3awrwk4fnlp.jpg?v=1793949921",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_vNWFfD0s_1791261176597_f94d3awrwk4fnlp.jpg?v=1793949921",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_vNWFfD0s_1791261176250_b3vyav0o7gugb1w.jpg?v=1793949921",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/2vUKkFN_8H7ZA1H43S_2026-09-29_1.jpg?v=1793949921"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful pop of cuteness to your collection with our Handcrafted Double Cherry Cushion Plushie. Made from soft, fluffy plushie yarn, this adorable design features two sweet cherry-inspired cushions joined together for a fun and cozy look.Soft, squishy, and irresistibly cute, it makes a charming decor piece or a unique gift for anyone who loves cute and aesthetic things. \u{1F352}\u2764\uFE0F\u2728Perfect for: Room decor, bed decor, gifting, birthdays, cute surprises, desk decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:17Z",
    publishedAt: "2026-11-06T07:25:18Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502149185599",
    shopifyId: "gid://shopify/Product/8502149185599",
    variantId: "gid://shopify/ProductVariant/44407740923967",
    handle: "flowers-mini-pink-pop-bouquet",
    name: "Mini Pink Pop Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 660,
    originalPrice: 830,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/eaGtbRHC_HNKP6069RI_2026-09-29_1.jpg?v=1793949919",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/eaGtbRHC_HNKP6069RI_2026-09-29_1.jpg?v=1793949919"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "A fun and adorable mini bouquet featuring handcrafted crochet blooms in playful shades of pink and warm yellow. The soft yarn texture gives each piece a cozy handmade feel, while the compact arrangement makes it perfect for a sweet little surprise.Beautifully finished with stylish wrapping and a delicate pink ribbon, Mini Pink Pop Bouquet is a cheerful, aesthetic gift that brings colour and charm to any occasion. \u{1F497}\u{1F380}\u2728Perfect for: Birthdays, friendship gifts, anniversaries, thank-you gifts, cute surprises, mini hampers & special occasions.\u2022 Feature: A fun and adorable mini bouquet featuring handcrafted crochet blooms in playful shades of pink and warm yellow. The soft yarn texture gives each piece a cozy handmade feel, while the compact arrangement makes it perfect for a sweet little surprise.\u2022 Feature: Beautifully finished with stylish wrapping and a delicate pink ribbon, Mini Pink Pop Bouquet is a cheerful, aesthetic gift that brings colour and charm to any occasion. \u{1F497}\u{1F380}\u2728\u2022 Perfect For: Birthdays, friendship gifts, anniversaries, thank-you gifts, cute surprises, mini hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:16Z",
    publishedAt: "2026-11-06T07:25:17Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502149054527",
    shopifyId: "gid://shopify/Product/8502149054527",
    variantId: "gid://shopify/ProductVariant/44407738400831",
    handle: "keychains-penguin-stick-blue",
    name: "Penguin Stick (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 600,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/4Qyruj2n_5RCHRWOFXV_2026-09-29_1.jpg?v=1793949918",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/4Qyruj2n_5RCHRWOFXV_2026-09-29_1.jpg?v=1793949918"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Add a little dose of cuteness to your bouquet with our Blue Penguin Crochet Stick! \u{1F499}\u{1F427} Handcrafted with soft yarn, this adorable penguin features a charming blue-and-white design and a neat stick stem, making it a playful addition to bouquets, hampers, and gifting arrangements.Perfect for penguin lovers and anyone who loves quirky handmade details, this crochet piece brings a fun and cheerful touch to any gift. \u2728Product Details:\u2022 \u{1F9F6} Handmade crochet\u2022 \u{1F499} Blue & white penguin design\u2022 \u{1F338} Stick-style arrangement\u2022 \u{1F381} Perfect for bouquets & hampers\u2022 \u2728 Cute, reusable & long-lasting decor",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:14Z",
    publishedAt: "2026-11-06T07:25:15Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502149021759",
    shopifyId: "gid://shopify/Product/8502149021759",
    variantId: "gid://shopify/ProductVariant/44407738368063",
    handle: "plushies-gojo-anime-plushie",
    name: "Gojo Anime Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 2200,
    originalPrice: 2750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_PwutjqL9_1791261151198_ksclw3pe43j8dlr.jpg?v=1793949917",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_PwutjqL9_1791261151198_ksclw3pe43j8dlr.jpg?v=1793949917",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_PwutjqL9_1791261152189_pksrthqvmxvn1mo.jpg?v=1793949917",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/RcDshDLZ_T5C2M00MH4_2026-09-29_1.jpg?v=1793949917"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "For the anime fans who know exactly who this is GOJO PLUSHIEis handmade stitch by stitch by our grandmother artisans. With his signature blindfold and effortless cool, he\u2019s the perfect grab for anyone who loves collecting anime-inspired keepsakes.Perfect for:\u{1F5A4} Anime fans and collectors\u{1F381} Gifting to someone who loves their favorite characters in a new form\u{1F4DA} Desk, shelf, or study-table decorBecause the strongest ones are always the softest at heart. \u{1F90D}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:25:13Z",
    publishedAt: "2026-11-06T07:25:14Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502148956223",
    shopifyId: "gid://shopify/Product/8502148956223",
    variantId: "gid://shopify/ProductVariant/44407735975999",
    handle: "flowers-fairyland-bouquet",
    name: "Fairyland Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3200,
    originalPrice: 4e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7BQ9Hp0P_1791261174219_gkjmgpx28g5j0hy.jpg?v=1793949916",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7BQ9Hp0P_1791261174219_gkjmgpx28g5j0hy.jpg?v=1793949916",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7BQ9Hp0P_1791261174458_ketmux7qruidndr.jpg?v=1793949916",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Pk9uVPgt_LDP4R8G4TZ_2026-09-29_1.jpg?v=1793949915"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A dreamy multicolour bouquet straight out of a storybook. Hand-crocheted blooms that stay magical long after the party's over.Made by our grandmother artisans in Surat. A gift for the dreamer in your life, or a pop of whimsy for your own shelf.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:11Z",
    publishedAt: "2026-11-06T07:25:12Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502148923455",
    shopifyId: "gid://shopify/Product/8502148923455",
    variantId: "gid://shopify/ProductVariant/44407735943231",
    handle: "plushies-duck-stick",
    name: "Duck Stick",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 420,
    originalPrice: 530,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xqj_-u9t_12YD7T1BV1_2026-09-29_1.jpg?v=1793949913",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xqj_-u9t_12YD7T1BV1_2026-09-29_1.jpg?v=1793949913",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xqj_-u9t_JC03RQPAXU_2026-09-29_2.jpg?v=1793949913"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add an adorable touch to your bouquets with our Handcrafted Duck Stick Crochet. This cute little duck is lovingly made with soft yarn and detailed crochet work, attached to a sturdy stem so it can easily be styled into bouquets, hampers, and gift arrangements.Its playful design makes it a fun alternative to traditional flowers and a keepsake that can be enjoyed long after the gift is received. \u{1F425}\u{1F49B}Perfect for: Cute bouquets, birthday gifts, gift hampers, kids\u2019 gifts, return gifts, special occasions & fun room decor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-11-06T07:25:10Z",
    publishedAt: "2026-11-06T07:25:11Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502148857919",
    shopifyId: "gid://shopify/Product/8502148857919",
    variantId: "gid://shopify/ProductVariant/44407733551167",
    handle: "flowers-sunshine-love-crochet-bouquet",
    name: "Sunshine Love Crochet Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3100,
    originalPrice: 3900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/12q581BS_MULBGXROID_2026-09-29_1.jpg?v=1793949912",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/12q581BS_MULBGXROID_2026-09-29_1.jpg?v=1793949912",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/12q581BS_I4NUDP22RN_2026-09-29_2.jpg?v=1793949912"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Bring a burst of colour and happiness with our Sunshine Love Crochet Bouquet. Featuring a statement yellow sunflower, vibrant red crochet blooms, delicate white flowers, cute heart-shaped accents, and fresh green foliage, this bouquet creates a cheerful and playful floral arrangement. \u{1F33B}\u2728Wrapped in soft pink and white layers with a beautiful pink mesh bow, it makes a charming everlasting keepsake that stays beautiful for a long time.Perfect for: Birthdays, anniversaries, friendship gifts, romantic gifting, thank-you gifts, special occasions, hampers & room decor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:09Z",
    publishedAt: "2026-11-06T07:25:10Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502148825151",
    shopifyId: "gid://shopify/Product/8502148825151",
    variantId: "gid://shopify/ProductVariant/44407733518399",
    handle: "flowers-double-shaded-rose-blue",
    name: "Double Shaded Rose Blue",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 750,
    originalPrice: 940,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ca9Crrvw_39HV92608T_2026-09-29_1.jpg?v=1793949911",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ca9Crrvw_39HV92608T_2026-09-29_1.jpg?v=1793949911",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ca9Crrvw_B3DJAIUOQ4_2026-09-29_2.jpg?v=1793949911"
    ],
    colorSwatches: [
      "#F472B6",
      "#BAE6FD"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a soft and elegant touch to your space with our Handcrafted Double Blue Shaded Rose Pot Crochet. Featuring two beautifully layered roses with a delicate blue-and-white shaded effect, paired with crochet greenery and a charming pot, this piece brings a dreamy floral touch to any setting. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a lovely everlasting decor piece and thoughtful gift.Size: 7.2 InchesColour: Blue & WhitePerfect for: Desk decor, room decor, office spaces, bedside tables, gifting, birthdays, anniversaries, hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:25:07Z",
    publishedAt: "2026-11-06T07:25:08Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8502148759615",
    shopifyId: "gid://shopify/Product/8502148759615",
    variantId: "gid://shopify/ProductVariant/44407731060799",
    handle: "flowers-regular-sunflower-pack-of-2",
    name: "Regular Sunflower",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/2xxxd-B2_FB5ZAKIVGV_2026-09-29_1.jpg?v=1793949909",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/2xxxd-B2_FB5ZAKIVGV_2026-09-29_1.jpg?v=1793949909"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "A crochet sunflower is a bright, handcrafted bloom with cheerful yellow petals and a textured center that captures the warmth of a real sunflower. Perfect for bouquets, gifts, or decor, it adds a joyful, everlasting touch of sunshine to any space.Quantity: 1 piece. Sold individually.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:06Z",
    publishedAt: "2026-11-06T07:25:07Z",
    collectionHandles: []
  },
  {
    id: "gid://shopify/Product/8502148726847",
    shopifyId: "gid://shopify/Product/8502148726847",
    variantId: "gid://shopify/ProductVariant/44407731028031",
    handle: "flowers-rustic-bloom",
    name: "Rustic Bloom",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 3900,
    originalPrice: 4900,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qZuzXoCp_1791261172557_8udpexjbbp67gaq.jpg?v=1793949908",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qZuzXoCp_1791261172557_8udpexjbbp67gaq.jpg?v=1793949908",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qZuzXoCp_1791261172607_1exmbpv4hvngq7a.jpg?v=1793949910",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3jYpR3_w_BXZKOY98RC_2026-09-29_1.jpg?v=1793949908",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_vCEoHZUT_1791261175171_pw43x7w9l7z3nm7.jpg?v=1793949908",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_vCEoHZUT_1791261174172_npksc1mz0ldc0g8.jpg?v=1793949908",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/U6QN2CI9_Q0R78TD9NX_2026-09-29_1.jpg?v=1793949908"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A bouquet that never wilts. \u{1F337}\u2728This handcrafted crochet bouquet brings together warm, earthy tones with delicate floral details, making it a beautiful keepsake for gifting or decorating your space.The bouquet features a thoughtfully arranged mix of crochet flowers and foliage, including:\u{1F337} Deep Burgundy Tulip \u2013 the dramatic centrepiece of the bouquet\u{1F33C} Cream Daisies \u2013 delicate blooms with warm yellow centres\u{1F90E} Rust/Burnt Orange Flowers \u2013 adding rich, autumn-inspired warmth\u{1F33F} Cream Lily-Style Blooms \u2013 large statement flowers with beautifully crocheted petals\u{1F342} Rust Orange Leaves \u2013 giving the arrangement depth and movement\u{1F7E4} Burgundy Berry Buds \u2013 small clustered blooms that add texture and contrast\u{1F331} Soft Green Leaves & Stems \u2013 bringing the entire arrangement together naturallyWrapped in elegant white translucent paper and finished with a deep red organza ribbon, every element is crocheted by hand, giving each bouquet its own character and tiny handmade variations.Perfect for birthdays, anniversaries, graduations, romantic gifts, celebrations, home decor, or simply as a little reminder that some flowers are meant to last forever.Handmade with yarn. Made to stay. \u2661\u2022 Feature: \u{1F337} Deep Burgundy Tulip \u2013 the dramatic centrepiece of the bouquet\u2022 Feature: \u{1F33C} Cream Daisies \u2013 delicate blooms with warm yellow centres\u2022 \u{1F90E} Rust/Burnt Orange Flowers \u2013 Adding Rich, Autumn: inspired warmth\u2022 \u{1F33F} Cream Lily: Style Blooms \u2013 large statement flowers with beautifully crocheted petals\u2022 Feature: \u{1F342} Rust Orange Leaves \u2013 giving the arrangement depth and movement\u2022 Feature: \u{1F7E4} Burgundy Berry Buds \u2013 small clustered blooms that add texture and contrast\u2022 Feature: \u{1F331} Soft Green Leaves & Stems \u2013 bringing the entire arrangement together naturally",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:04Z",
    publishedAt: "2026-11-06T07:25:05Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502148661311",
    shopifyId: "gid://shopify/Product/8502148661311",
    variantId: "gid://shopify/ProductVariant/44407728635967",
    handle: "flowers-batman-tulip-bouquet",
    name: "Batman Tulip Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1700,
    originalPrice: 2150,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pLiV2WEh_9BTIM9DBFB_2026-09-29_1.jpg?v=1793949907",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pLiV2WEh_9BTIM9DBFB_2026-09-29_1.jpg?v=1793949907",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pLiV2WEh_LEU7M955WL_2026-09-29_2.jpg?v=1793949907"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "\u2022 Premium Quality: The Batman Tulip Bouquet Is Handcrafted From Crochet Yarn, Delivering A Beautifully Textured, Artisanal Finish That Stands Apart From Conventional Floral Arrangements.\u2022 Product Design: Inspired By The Iconic Batman Theme, This Multicolor Tulip Bouquet Brings A Playful Yet Decorative Character To Any Space, Shelf, Or Gifting Occasion.\u2022 User Experience: Unlike Fresh Flowers, This Crochet Bouquet Requires Zero Maintenance, Retains Its Shape And Colour Indefinitely, And Remains A Lasting Keepsake For Its Recipient.\u2022 Versatile Occasion: Perfectly Suited For Gifting, Birthday Celebrations, Themed Parties, Or As A Charming Accent Piece For Home Or Desk D\xE9cor.\u2022 Quality Assurance: Thoughtfully Handmade By Knotsnco In India, Each Bouquet Reflects Careful Attention To Detail And Consistent Craftsmanship Across Every Piece.\u2022 Ideal For: An Inspired Choice For Batman Fans, Pop-Culture Enthusiasts, And Anyone Seeking A Unique, Long-Lasting Alternative To Traditional Flower Bouquets.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:25:03Z",
    publishedAt: "2026-11-06T07:25:04Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502148595775",
    shopifyId: "gid://shopify/Product/8502148595775",
    variantId: "gid://shopify/ProductVariant/44407726243903",
    handle: "keychains-octopus-keychain-pack-of-2",
    name: "Octopus Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mEdfTHT_FQYBFEP9N4_2026-09-29_1.jpg?v=1793949905",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mEdfTHT_FQYBFEP9N4_2026-09-29_1.jpg?v=1793949905",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mEdfTHT_DW2N69MANK_2026-09-29_2.jpg?v=1793949905",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mEdfTHT_DZYE6H3OD7_2026-09-29_3.jpg?v=1793949905"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A crochet octopus keychain is a small, handmade accessory crafted with yarn, featuring a cute octopus design with tiny tentacles and a soft, textured finish. Lightweight and durable, it\u2019s perfect for adding a playful, handcrafted charm to keys, bags, or pouches.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-11-06T07:24:58Z",
    publishedAt: "2026-11-06T07:25:02Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8502148530239",
    shopifyId: "gid://shopify/Product/8502148530239",
    variantId: "gid://shopify/ProductVariant/44407723851839",
    handle: "plushies-heart-plushie",
    name: "Heart Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_S1joXZHQ_1791261165706_rszy83chhrcpyp6.jpg?v=1793949900",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_S1joXZHQ_1791261165706_rszy83chhrcpyp6.jpg?v=1793949900",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_S1joXZHQ_1791261166017_p8avr2g8cr99e96.jpg?v=1793949900",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/O82zd18P_N3SE6JAXCU_2026-09-29_1.jpg?v=1793949900"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "A crochet heart plushie is a soft, handcrafted stuffed toy made using yarn and crochet techniques, shaped like a heart. It has a cozy, textured feel and a charming handmade look, often finished with neat stitching and gentle curves. Lightweight and huggable, it\u2019s commonly used as a thoughtful gift, decor accent, or keepsake to express love, care, and warmth.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:55Z",
    publishedAt: "2026-11-06T07:24:57Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502148399167",
    shopifyId: "gid://shopify/Product/8502148399167",
    variantId: "gid://shopify/ProductVariant/44407719067711",
    handle: "flowers-shaded-rose-peach-pack-of-2",
    name: "Shaded Rose Peach - Pack of 2",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rigCPpe__8408BUS11O_2026-09-29_2.jpg?v=1793949895",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rigCPpe__8408BUS11O_2026-09-29_2.jpg?v=1793949895",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rigCPpe__8E3P4YKPQE_2026-09-29_1.jpg?v=1793949895"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a soft and elegant touch to your floral collection with our Handcrafted Shaded Peach & White Rose Crochet. Featuring beautifully layered petals with a delicate peach-to-white shaded effect, this 10-inch rose brings a warm, dreamy charm to any bouquet or space. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh roses.Size: 10 InchesColour: Peach & WhitePerfect for: Bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:52Z",
    publishedAt: "2026-11-06T07:24:53Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502148366399",
    shopifyId: "gid://shopify/Product/8502148366399",
    variantId: "gid://shopify/ProductVariant/44407716675647",
    handle: "plushies-kamal-ganesh-ji",
    name: "Kamal Ganesh Ji",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1200,
    originalPrice: 1500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_hFM6suyx_1791261165761_h5bvg4yao1oyc51.jpg?v=1793949894",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_hFM6suyx_1791261165761_h5bvg4yao1oyc51.jpg?v=1793949894",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_hFM6suyx_1791261167996_l0n6uv716dtyo1m.jpg?v=1793949894",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/XowVXkye_LCBC835LK7_2026-09-29_1.jpg?v=1793949894"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "\u2022 Safe Materials: The Kamal Ganesh Ji Crochet Plushie Is Handcrafted From Soft Crochet Yarn, Offering A Gentle, Tactile Texture That Is Safe And Pleasant To Handle.\u2022 Stylish Design: Presented In A Vibrant Multicolor Palette, This Plushie Artfully Renders The Beloved Form Of Ganesh Ji With Devotional Detail And Crochet Craftsmanship By Knotsnco.\u2022 Play Experience: Designed For Companionship And Display, The Plushie Brings A Comforting And Spiritually Uplifting Presence To Any Room, Shelf, Or Altar Setting.\u2022 Versatile Occasion: Ideal For Gifting, Collecting, And D\xE9cor, It Makes A Meaningful Offering For Festivals Such As Ganesh Chaturthi, Diwali, Housewarmings, And Personal Milestones.\u2022 Quality Assurance: Proudly Made In India By Knotsnco, Each Plushie Reflects Consistent Handcraft Quality And The Care Of Skilled Artisans.\u2022 Ideal For: A Cherished Choice For Devotees, Collectors, And D\xE9cor Enthusiasts Who Wish To Celebrate Faith And Artistry Through A Uniquely Handcrafted Crochet Keepsake.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:50Z",
    publishedAt: "2026-11-06T07:24:51Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502148300863",
    shopifyId: "gid://shopify/Product/8502148300863",
    variantId: "gid://shopify/ProductVariant/44407716642879",
    handle: "flowers-sunflower-with-honeybee-pot",
    name: "Sunflower With Honeybee Pot",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 700,
    originalPrice: 880,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sCBiY-lY_JZ9IDV692P_2026-09-29_1.jpg?v=1793949892",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sCBiY-lY_JZ9IDV692P_2026-09-29_1.jpg?v=1793949892",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sCBiY-lY_3FN3GGPFJK_2026-09-29_2.jpg?v=1793949892"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Brighten up your floral collection with our Handcrafted Sunflower with Honeybee Crochet. Featuring a cheerful sunflower paired with an adorable honeybee accent, this 8-inch piece adds a playful and sunny touch to bouquets, decor, and gifting. \u{1F33B}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a charming everlasting floral keepsake.Size: 8 InchesPerfect for: Bouquets, gifting, hampers, room decor, birthdays, friendship gifts, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:49Z",
    publishedAt: "2026-11-06T07:24:50Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502148235327",
    shopifyId: "gid://shopify/Product/8502148235327",
    variantId: "gid://shopify/ProductVariant/44407714512959",
    handle: "bags-evil-eye-coin-pouch",
    name: "Evil Eye Coin Pouch",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 510,
    originalPrice: 615,
    discount: "17% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_nORqeeTs_1791261137313_wj8q4m2jg28vuq6.jpg?v=1793949892",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_nORqeeTs_1791261137313_wj8q4m2jg28vuq6.jpg?v=1793949892",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_nORqeeTs_1791261137426_avt304prgz0caqv.jpg?v=1793949891",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Tp4vSMfa_FXCRL3UC3S_2026-09-29_1.jpg?v=1793949891"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "A crochet evil eye coin pouch is a handcrafted small pouch made with yarn using crochet techniques, designed to hold coins, small change, or tiny essentials. It typically features a crocheted evil eye motif\u2014a symbolic eye pattern believed to protect against negative energy and bring good luck. This cozy, boho-style accessory blends function with charm, making it a cute everyday pouch or thoughtful gift with a protective, handmade touch.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-11-06T07:24:47Z",
    publishedAt: "2026-11-06T07:24:49Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8502148169791",
    shopifyId: "gid://shopify/Product/8502148169791",
    variantId: "gid://shopify/ProductVariant/44407714447423",
    handle: "keychains-penguin-stick-pink",
    name: "Penguin Stick Pink",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 600,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/N6QHx11j_RWMFXFCUOF_2026-09-29_1.jpg?v=1793949888",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/N6QHx11j_RWMFXFCUOF_2026-09-29_1.jpg?v=1793949888",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MLLAc2yN_1791261154433_w3ho53gmfjvuy2m.jpg?v=1793949889"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a little cuteness to your gifting with our Pink Penguin Crochet Stick! \u{1FA77}\u{1F427} Handcrafted with soft crochet yarn, this adorable penguin features a sweet pink finish and a charming character design that instantly adds a playful touch to any bouquet or gift arrangement.Perfect for bouquets, hampers, desk decor, return gifts, and cute gifting surprises, it\u2019s a fun handmade accent that makes every gift feel extra special. \u2728Product Highlights:\u{1FA77} Cute pink penguin design\u{1F9F6} Soft, handcrafted crochet finish\u{1F381} Perfect for bouquets & hampers\u2728 Lightweight and decorative\u{1F495} A fun gift for penguin lovers and cute-aesthetic lovers\u2022 Feature: \u{1FA77} Cute pink penguin design\u2022 Feature: \u{1F9F6} Soft, handcrafted crochet finish\u2022 Feature: \u{1F381} Perfect for bouquets & hampers\u2022 Feature: \u2728 Lightweight and decorative\u2022 \u{1F495} A Fun Gift For Penguin Lovers And Cute: aesthetic lovers",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:45Z",
    publishedAt: "2026-11-06T07:24:46Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502148104255",
    shopifyId: "gid://shopify/Product/8502148104255",
    variantId: "gid://shopify/ProductVariant/44407712317503",
    handle: "plushies-cloud-plushie",
    name: "Cloud Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 2400,
    originalPrice: 3e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/HwcNHEuN_N4U21YJXUA_2026-09-29_1.jpg?v=1793949888",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/HwcNHEuN_N4U21YJXUA_2026-09-29_1.jpg?v=1793949888",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/HwcNHEuN_4LOBZPNZVI_2026-09-29_2.jpg?v=1793949888"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "\u2022 Safe Materials: The Cloud Plushie Is Handcrafted From Soft Crochet Yarn By Knotsnco, Delivering A Gentle, Tactile Quality That Makes It A Comforting And Charming Companion.\u2022 Stylish Design: Presented In A Delightful Multicolor Finish, This Cloud-Shaped Plushie Brings A Whimsical And Playful Aesthetic To Any Shelf, Desk, Or Room Display.\u2022 Play Experience: Designed For Both Companionship And Decorative Display, This Plushie Adds A Dreamy, Handmade Touch To Any Living Space Or Collection.\u2022 Versatile Occasion: Ideal For Gifting, Collecting, And Home D\xE9cor, The Cloud Plushie Makes A Thoughtful And Memorable Present For A Wide Range Of Occasions.\u2022 Quality Assurance: Each Piece Is Lovingly Crafted In India By Knotsnco, Ensuring Consistent Quality And Artisan Attention To Detail In Every Stitch.\u2022 Ideal For: A Perfect Choice For Plushie Enthusiasts, D\xE9cor Lovers, And Anyone Who Appreciates The Charm Of Handmade Crochet Creations.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:45Z",
    publishedAt: "2026-11-06T07:24:45Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502148071487",
    shopifyId: "gid://shopify/Product/8502148071487",
    variantId: "gid://shopify/ProductVariant/44407712284735",
    handle: "plushies-shiv-ji-mahadev-crochet-plushie",
    name: "Shiv Ji Mahadev Crochet Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HgQnqaPc_1791261176552_18zny8bz4rpm244.jpg?v=1793949888",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HgQnqaPc_1791261176552_18zny8bz4rpm244.jpg?v=1793949888",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HgQnqaPc_1791261176822_nmee43risi4cqzz.jpg?v=1793949887",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zKzKL0Ko_FOBEWNLH5W_2026-09-29_1.jpg?v=1793949887",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_UyhpGvzu_1791261176098_k3jcy25fv7fnsz5.jpg?v=1793949887",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_UyhpGvzu_1791261173740_7u2dhe8x0yq9447.jpg?v=1793949887",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pYY-ZAOn_QMV6BPUCY0_2026-09-29_1.jpg?v=1793949887"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "\u2022 Safe Materials: The Shiv Ji Mahadev Crochet Plushie Is Crafted From Soft Crochet Yarn, Making It A Tactile And Warmly Textured Keepsake That Is Gentle To The Touch.\u2022 Stylish Design: Intricately Handcrafted By Knotsnco, This Multicolor Plushie Brings The Divine Form Of Mahadev To Life With Artful Crochet Detailing And Devotional Character.\u2022 Play Experience: Designed For Display And Companionship, This Plushie Strikes A Meaningful Balance Between Decorative Charm And Comforting Presence In Any Space.\u2022 Versatile Occasion: Ideal For Gifting, Collecting, And Home D\xE9cor, It Serves As A Thoughtful Offering For Festivals, Housewarmings, And Devotional Celebrations Alike.\u2022 Quality Assurance: Proudly Made In India By Knotsnco, Each Piece Reflects Dedicated Handcraft Quality And Consistent Attention To Detail.\u2022 Ideal For: Suited For Devotees, Collectors, And D\xE9cor Enthusiasts Seeking A Unique, Spiritually Inspired Crochet Art Piece That Doubles As A Cherished Keepsake.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:44Z",
    publishedAt: "2026-11-06T07:24:44Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502147973183",
    shopifyId: "gid://shopify/Product/8502147973183",
    variantId: "gid://shopify/ProductVariant/44407710122047",
    handle: "flowers-small-pink-forest",
    name: "Small Pink Forest",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_LAzzz3K5_1791261160469_xixk7rrivitsq2z.jpg?v=1793949886",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_LAzzz3K5_1791261160469_xixk7rrivitsq2z.jpg?v=1793949886",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_LAzzz3K5_1791261161124_makpf67rvcthrbp.jpg?v=1793949886",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/kweEBt8b_7BVGMYD12V_2026-09-29_1.jpg?v=1793949886"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "An elegant crochet bouquet featuring graceful lilies paired with delicate open tulips, symbolizing purity, love, and new beginnings. Handcrafted with fine detailing, this timeless arrangement adds a touch of sophistication and charm\u2014perfect for heartfelt gifting or beautiful home decor that lasts forever. \u{1F338}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:42Z",
    publishedAt: "2026-11-06T07:24:43Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147940415",
    shopifyId: "gid://shopify/Product/8502147940415",
    variantId: "gid://shopify/ProductVariant/44407710089279",
    handle: "flowers-berry-ivory-crochet-bouquet",
    name: "Berry Ivory Crochet Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 4500,
    originalPrice: 5650,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZsnshivU_N03UAPS253_2026-09-29_1.jpg?v=1793949885",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZsnshivU_N03UAPS253_2026-09-29_1.jpg?v=1793949885"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "A beautifully handcrafted bouquet featuring rich burgundy blooms, elegant white flowers, delicate floral fillers, and lush crochet leaves. Wrapped in deep burgundy paper with a soft lace ribbon, this bouquet has a romantic, elegant, and sophisticated charm. \u{1F339}\u2728Perfect for: Birthdays, anniversaries, romantic gifting, friendship gifts, thank-you gifts, special occasions, hampers & home decor.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:41Z",
    publishedAt: "2026-11-06T07:24:42Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147907647",
    shopifyId: "gid://shopify/Product/8502147907647",
    variantId: "gid://shopify/ProductVariant/44407710056511",
    handle: "home-decor-puffy-sunflower-frame",
    name: "Puffy Sunflower Frame",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 700,
    originalPrice: 880,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GzWHNryG_Q71ZCDQ83J_2026-09-29_1.jpg?v=1793949884",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GzWHNryG_Q71ZCDQ83J_2026-09-29_1.jpg?v=1793949884",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_I4rX4lsE_1791261147784_g4z4qifwy2x2ffo.jpg?v=1793949884",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_I4rX4lsE_1791261148207_wr9exjrj0vndt40.jpg?v=1793949884"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "\u2022 Material & Finish: The Puffy Sunflower Frame Is Handcrafted Using Crochet Yarn, Giving It A Soft, Textured Finish That Adds A Warm And Artisanal Character To Any Space.\u2022 Aesthetic Appeal: Shaped Like A Cheerful Sunflower With A Puffy, Dimensional Crochet Construction, This Frame Brings A Playful And Nature-Inspired Decorative Accent To Shelves, Desks, Or Walls.\u2022 Ergonomics & Usability: Designed To Hold A Photograph Or Small Memento, This Frame Functions As Both A Practical Keepsake Display And A Standalone Decorative Object.\u2022 Versatile Occasion: Equally Suited For Home Styling And Gifting, This Piece Works Beautifully As A Birthday Present, Housewarming Gift, Or A Personal Desk Accent.\u2022 Durable Construction: Woven With Care By Skilled Artisans In India Under The Knotsnco Brand, This Frame Is Built To Retain Its Shape And Vibrancy Over Time Without Wilting Or Fading.\u2022 Home Essential: A Cheerful And One-Of-A-Kind Addition To Any Home Or Workspace, The Puffy Sunflower Frame Brings Handmade Charm And A Pop Of Multicolor Warmth To Everyday Surroundings.",
    tags: [
      "gift",
      "handmade",
      "knotsnco-collection-home-decor"
    ],
    createdAt: "2026-11-06T07:24:41Z",
    publishedAt: "2026-11-06T07:24:41Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8502147874879",
    shopifyId: "gid://shopify/Product/8502147874879",
    variantId: "gid://shopify/ProductVariant/44407707926591",
    handle: "plushies-hanuman-ji-plushie",
    name: "Hanuman Ji Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_CzJYa3Nx_1791261159825_w9j1t6pf454g6s0.jpg?v=1793949883",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_CzJYa3Nx_1791261159825_w9j1t6pf454g6s0.jpg?v=1793949883",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_CzJYa3Nx_1791261160092_wdqdu6bp5osljfb.jpg?v=1793949883",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/aEa-WwfV_FECPZ7R6GK_2026-09-29_1.jpg?v=1793949883"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Bring home strength, devotion, and comfort with this adorable Hanuman plushie. Crafted from ultra-soft premium fabric and filled with cuddly plush cotton, this charming companion captures the divine energy and lovable spirit of Hanuman Ji in a cute, huggable form. Featuring detailed embroidery, vibrant colors, and a gentle smiling expression, it\u2019s perfect for kids, devotees, collectors, or anyone looking for a meaningful gift.Whether placed in a bedroom, prayer corner, car dashboard, or office desk, this plushie adds warmth, positivity, and spiritual charm to any space. Lightweight, durable, and safe for all ages, it\u2019s designed for everyday hugs and lasting comfort.Features:Soft, skin-friendly plush fabricPremium cotton filling for extra softnessCute devotional design with detailed finishingIdeal for gifting, decor, and collectionLightweight and easy to carrySuitable for children and adults alikeA perfect blend of devotion and cuteness, this Hanuman Ji plushie is more than a toy it\u2019s a comforting companion filled with blessings and positivity.\u2022 Soft, Skin: friendly plush fabric\u2022 Feature: Premium cotton filling for extra softness\u2022 Feature: Cute devotional design with detailed finishing\u2022 Feature: Ideal for gifting, decor, and collection\u2022 Feature: Lightweight and easy to carry\u2022 Feature: Suitable for children and adults alike",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:40Z",
    publishedAt: "2026-11-06T07:24:40Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502147809343",
    shopifyId: "gid://shopify/Product/8502147809343",
    variantId: "gid://shopify/ProductVariant/44407707893823",
    handle: "plushies-snoopy-plushie",
    name: "Snoopy Plushie",
    subtitle: "Handmade Crochet Plushies",
    category: "Plushies",
    rawCategory: "Plushies",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160491_7m8icj05q4ucs7u.jpg?v=1793949882",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160491_7m8icj05q4ucs7u.jpg?v=1793949882",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_jNuEnN6i_1791261160774_xuc01si95x02g5m.jpg?v=1793949883",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/gBTBf62I_0HD4H56CAI_2026-09-29_1.jpg?v=1793949883"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "A crochet Snoopy plushie is a handmade yarn toy inspired by the iconic Snoopy character, featuring soft textures and detailed stitching. Cute, cuddly, and full of charm, it\u2019s a cozy keepsake or gift that adds a playful, handcrafted touch to any space.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:39Z",
    publishedAt: "2026-11-06T07:24:40Z",
    collectionHandles: [
      "plushies"
    ]
  },
  {
    id: "gid://shopify/Product/8502147776575",
    shopifyId: "gid://shopify/Product/8502147776575",
    variantId: "gid://shopify/ProductVariant/44407707861055",
    handle: "flowers-sunshine-mini-bouquet",
    name: "Sunshine Mini Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ihGDUhp0_1791261173247_y9g0jpwg3jz4hn5.jpg?v=1793949882",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ihGDUhp0_1791261173247_y9g0jpwg3jz4hn5.jpg?v=1793949882",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/CLp6NiwF_5YE8HLATS8_2026-09-29_1.jpg?v=1793949882"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Bring a little sunshine wherever you go \u{1F33B}Our Mini Sunflower Bouquet is handcrafted with soft yarn and a whole lot of love \u2014 a forever bloom that never fades. Perfect for gifting, desk decor, car aesthetics, surprise hampers, or simply making someone smile.Each bouquet is carefully crocheted by hand, making every piece unique in its own beautiful way. Small in size, but full of warmth, charm, and happy vibes.\u2728 Handmade with premium yarn\u2728 Lightweight & long-lasting\u2728 Perfect for gifts, hampers & room decor\u2728 Zero maintenance, forever bloomingA tiny bouquet with big main-character energy \u{1F49B}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:38Z",
    publishedAt: "2026-11-06T07:24:39Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147743807",
    shopifyId: "gid://shopify/Product/8502147743807",
    variantId: "gid://shopify/ProductVariant/44407705731135",
    handle: "keychains-strawberry-stick",
    name: "Strawberry Stick",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xaof9daS_AW30XRSS6D_2026-09-29_1.jpg?v=1793949881",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xaof9daS_AW30XRSS6D_2026-09-29_1.jpg?v=1793949881",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xaof9daS_6A4I7IBLGL_2026-09-29_2.jpg?v=1793949880"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a cute and playful touch to your bouquet with our Handcrafted Strawberry Crochet Stick. Carefully made with soft, high-quality yarn, this adorable crochet strawberry features charming details and a sturdy stem, making it a perfect addition to flower bouquets and custom gift arrangements.Unlike fresh decorative elements, it can be kept as a sweet little keepsake for years. Mix and match it with crochet flowers, tulips, and other cute elements to create a unique and personalised bouquet. \u{1F353}\u2728Perfect for: Custom bouquets, gift hampers, birthdays, anniversaries, Valentine\u2019s Day & special surprises.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:38Z",
    publishedAt: "2026-11-06T07:24:38Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147678271",
    shopifyId: "gid://shopify/Product/8502147678271",
    variantId: "gid://shopify/ProductVariant/44407705698367",
    handle: "keychains-sunflower-teddy-valley",
    name: "Sunflower Teddy Valley",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 5e3,
    originalPrice: 6250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/QOnqqEov_QNGCREQ7EG_2026-09-29_1.jpg?v=1793949880",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/QOnqqEov_QNGCREQ7EG_2026-09-29_1.jpg?v=1793949880",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__o4XZquk_1791261175620_t67hwjylmjpozjp.jpg?v=1793949880",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__o4XZquk_1791261175282_h4mgb8ncycpgkc5.jpg?v=1793949880"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Make every celebration extra special with our Big Bunny Crochet Bouquet, a cheerful and beautifully curated arrangement featuring a cute brown crochet bunny, a statement XL sunflower, a playful honeybee stick, delicate yellow & white rose sticks, and soft baby\u2019s breath fillers.Thoughtfully arranged with a warm mix of colours and textures, this bouquet brings together cuteness, charm, and everlasting flowers in one memorable gift. Every element is handcrafted with care, making it a unique keepsake that can be enjoyed long after the occasion. \u{1F49B}\u{1F33B}\u{1F41D}\u2728Perfect for: Birthdays, anniversaries, friendship gifts, cute surprises, special celebrations, gift hampers & memorable occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-11-06T07:24:37Z",
    publishedAt: "2026-11-06T07:24:37Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147645503",
    shopifyId: "gid://shopify/Product/8502147645503",
    variantId: "gid://shopify/ProductVariant/44407705665599",
    handle: "flowers-mini-blush-garden-bouquet",
    name: "Mini Blush Garden Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 560,
    originalPrice: 700,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/JE6OgfH7_A8JZX0O2NW_2026-09-29_1.jpg?v=1793949879",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/JE6OgfH7_A8JZX0O2NW_2026-09-29_1.jpg?v=1793949879"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "A charming little arrangement featuring soft pink and cream crochet roses, delicate green leaves, and a beautifully wrapped finish with a sheer pink ribbon. The pastel colour combination gives it a sweet, elegant, and cozy aesthetic, making it perfect for thoughtful gifting.Handcrafted with love, this mini bouquet is a beautiful everlasting alternative to fresh flowers and can be treasured as a keepsake long after the occasion. \u{1F497}\u{1F337}\u2728Perfect for: Birthdays, friendship gifts, anniversaries, thank-you gifts, mini hampers, desk decor & special surprises.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:36Z",
    publishedAt: "2026-11-06T07:24:36Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147612735",
    shopifyId: "gid://shopify/Product/8502147612735",
    variantId: "gid://shopify/ProductVariant/44407705632831",
    handle: "plushies-small-sunflower-valley-w-duck",
    name: "Small Sunflower Valley W Duck",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1599,
    originalPrice: 2e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mIKZR9WF_PKXCYUOE1I_2026-09-29_1.jpg?v=1793949879",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mIKZR9WF_PKXCYUOE1I_2026-09-29_1.jpg?v=1793949879",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/mIKZR9WF_AV4FSZVOZ9_2026-09-29_2.jpg?v=1793949879"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Yellow",
    description: "\u2022 Safe Materials: The Small Sunflower Valley With Duck Plushie Is Handcrafted From Soft Crochet Yarn, Creating A Warmly Textured And Huggable Companion That Is Gentle And Safe To Handle.\u2022 Stylish Design: Combining A Cheerful Sunflower Setting With An Endearing Duck Character In A Vibrant Multicolor Palette, This Plushie Brings Whimsy And Charm To Any Display Or Gifting Moment.\u2022 Play Experience: Thoughtfully Designed For Companionship And Display Use, This Delightful Crochet Piece Adds A Playful, Nature-Inspired Character To Desks, Shelves, And Nursery Spaces.\u2022 Versatile Occasion: Ideal For Gifting, Collecting, And D\xE9cor, It Suits Birthdays, Baby Showers, And Everyday Gifting Occasions With Equal Ease.\u2022 Quality Assurance: Made In India By Knotsnco, Each Plushie Is Individually Handcrafted To Deliver A Consistent, High-Quality Finish That Reflects True Artisanal Care.\u2022 Ideal For: A Perfect Pick For Lovers Of Handmade Crochet Art, Nature-Themed D\xE9cor Enthusiasts, And Anyone Seeking A Unique, Character-Rich Gift That Stands Apart From Mass-Produced Alternatives.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-plushies"
    ],
    createdAt: "2026-11-06T07:24:35Z",
    publishedAt: "2026-11-06T07:24:36Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147514431",
    shopifyId: "gid://shopify/Product/8502147514431",
    variantId: "gid://shopify/ProductVariant/44407703470143",
    handle: "flowers-golden-glow",
    name: "Golden Glow",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1100,
    originalPrice: 1400,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HlaGdz4d_1791261152985_uvfj3vvo6fyywq7.jpg?v=1793949877",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HlaGdz4d_1791261152985_uvfj3vvo6fyywq7.jpg?v=1793949877",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_HlaGdz4d_1791261153420_2f41qna5p3a1l8f.jpg?v=1793949877",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DhWCouqH_O9K9P1IERS_2026-09-29_1.jpg?v=1793949877"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Golden Glow is a beautifully handcrafted crochet bouquet featuring a vibrant sunflower as the centerpiece, complemented by delicate white daisy fillers and soft green leaf accents. Thoughtfully designed to capture the warmth and charm of fresh flowers, this bouquet offers a timeless look that never fades. Unlike real flowers, it requires no maintenance and lasts forever\u2014making it a meaningful and budget-friendly alternative to original floral arrangements. Elegant, sustainable, and handcrafted with care, Golden Glow brings everlasting sunshine to any space. \u{1F33B}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:34Z",
    publishedAt: "2026-11-06T07:24:34Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147481663",
    shopifyId: "gid://shopify/Product/8502147481663",
    variantId: "gid://shopify/ProductVariant/44407703437375",
    handle: "flowers-graduation-bouquet",
    name: "Graduation Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 2400,
    originalPrice: 3e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/kUyAsftQ_BDUZ7MERT0_2026-09-29_1.jpg?v=1793949876",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/kUyAsftQ_BDUZ7MERT0_2026-09-29_1.jpg?v=1793949876"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Celebrate the big milestone with flowers that last as long as the memory. A cheerful multicolour crochet bouquet made for graduation day, farewells and proud moments.Handmade by our grandmother artisans in Surat, so it becomes a keepsake long after the ceremony.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:33Z",
    publishedAt: "2026-11-06T07:24:33Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147416127",
    shopifyId: "gid://shopify/Product/8502147416127",
    variantId: "gid://shopify/ProductVariant/44407701307455",
    handle: "flowers-mini-pure-bloom-bouquet",
    name: "Mini Pure Bloom Bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 860,
    originalPrice: 1100,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_s393Do7U_1791261163837_m3aolk6k4yic527.jpg?v=1793949876",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_s393Do7U_1791261163837_m3aolk6k4yic527.jpg?v=1793949876",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_s393Do7U_1791261164135_elj291i0pzoj6w4.jpg?v=1793949876",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/p2q3u27l_TFRI3VA458_2026-09-29_1.jpg?v=1793949875"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "A simple and elegant arrangement featuring two handcrafted white crochet roses, paired with a delicate leaf stick and soft baby\u2019s breath filler. The classic white and green combination gives this mini bouquet a fresh, graceful, and timeless look.Beautifully arranged for a minimal yet thoughtful gifting experience, this bouquet is a lovely everlasting keepsake that adds a touch of handmade charm to any occasion. \u{1F90D}\u{1F33F}\u2728Includes: 2 White Roses + 1 Leaf Stick + 1 Baby\u2019s BreathPerfect for: Birthdays, anniversaries, friendship gifts, thank-you gifts, mini hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:32Z",
    publishedAt: "2026-11-06T07:24:33Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147383359",
    shopifyId: "gid://shopify/Product/8502147383359",
    variantId: "gid://shopify/ProductVariant/44407701274687",
    handle: "home-decor-multicolor-crochet-decorative-accessory",
    name: "White lotus bouquet",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1425,
    originalPrice: 1800,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NnygiSUm_ATND2NKNIG_2026-09-29_1.jpg?v=1793949875",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NnygiSUm_ATND2NKNIG_2026-09-29_1.jpg?v=1793949875",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NnygiSUm_MCYK36CR6W_2026-09-29_2.jpg?v=1793949875"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u2022 Premium Quality: This Crochet Decorative Accessory By Knotsnco Is Handcrafted From Soft Crochet Yarn, Resulting In A Richly Textured And Durable Piece With Artisanal Character.\u2022 Product Design: Presented In A Vibrant Multicolor Palette, The Piece Showcases The Intricate Stitch Work And Creative Craft Traditions That Define The Knotsnco Aesthetic.\u2022 User Experience: Lightweight And Thoughtfully Constructed, This Crochet Accessory Integrates Seamlessly Into Everyday Styling Or Display Arrangements Without Added Bulk.\u2022 Versatile Occasion: Suited For Accessory Use, Decorative Display, And Gifting, It Transitions Effortlessly Between Personal Adornment And Home Accent Roles.\u2022 Quality Assurance: Made In India By Knotsnco, Each Piece Is The Result Of Careful Handcrafting That Upholds Consistent Quality Across Every Unit.\u2022 Ideal For: A Fitting Choice For Those Who Appreciate Handmade Crochet Artistry, Whether As A Personal Accessory, A Shelf Accent, Or A Heartfelt Gift For A Loved One.",
    tags: [
      "gift",
      "handmade",
      "knotsnco-collection-home-decor"
    ],
    createdAt: "2026-11-06T07:24:31Z",
    publishedAt: "2026-11-06T07:24:32Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147350591",
    shopifyId: "gid://shopify/Product/8502147350591",
    variantId: "gid://shopify/ProductVariant/44407701241919",
    handle: "flowers-big-leaf-pack-of-2",
    name: "Big Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6Ql7VWqO_29EEXK9N5A_2026-09-29_1.jpg?v=1793949874",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/6Ql7VWqO_29EEXK9N5A_2026-09-29_1.jpg?v=1793949874"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Green",
    description: "Add a beautiful touch of greenery to your floral arrangements with our Handcrafted Big Leaf Crochet. Featuring a large, detailed leaf design with a soft natural texture, this crochet piece is perfect for adding volume, depth, and a fresh botanical feel to bouquets.Easy to pair with crochet flowers, buds, and fillers, it helps create fuller, more elegant, and visually balanced arrangements. \u{1F33F}\u2728Perfect for: Bouquet fillers, custom bouquets, floral arrangements, gift hampers, home decor & special occasions.Quantity: 1 piece. Sold individually.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:31Z",
    publishedAt: "2026-11-06T07:24:31Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147285055",
    shopifyId: "gid://shopify/Product/8502147285055",
    variantId: "gid://shopify/ProductVariant/44407699079231",
    handle: "flowers-cynthia-flower",
    name: "Cynthia Flower",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 389,
    originalPrice: 490,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tVqqd0wG_DMNCYKHFRL_2026-09-29_1.jpg?v=1793949873",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tVqqd0wG_DMNCYKHFRL_2026-09-29_1.jpg?v=1793949873"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Bring a touch of elegance and colour to your arrangements with our Handcrafted Liwisia Stick Crochet. Featuring beautifully layered purple petals with delicate detailing, this charming crochet flower is carefully handmade to create a graceful and eye-catching look.Attached to a slender green stem, it is perfect for adding a unique floral touch to bouquets and gift arrangements. Unlike fresh flowers, this everlasting crochet bloom stays beautiful for years, making it a lovely keepsake for someone special. \u{1F49C}\u2728Perfect for: Bouquets, custom hampers, birthdays, anniversaries, gifting, home decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:30Z",
    publishedAt: "2026-11-06T07:24:30Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147252287",
    shopifyId: "gid://shopify/Product/8502147252287",
    variantId: "gid://shopify/ProductVariant/44407699046463",
    handle: "flowers-pink-daisy",
    name: "Pink Daisy",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 300,
    discount: "17% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/T7DyBSJ_81OPOG4MWB_2026-09-29_1.jpg?v=1793949872",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/T7DyBSJ_81OPOG4MWB_2026-09-29_1.jpg?v=1793949872",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Yd8VrZwa_1791261138063_859xp2lazd0veuq.jpg?v=1793949872"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Sweet, cheerful, and full of charm, our Handcrafted Pink Daisy Crochet Flower is a beautiful addition to any bouquet or gift. Featuring delicate pink crocheted petals, a bright centre, and a detailed green stem with a leaf, each flower is carefully handmade with love and attention to detail.Unlike fresh flowers, this adorable daisy stays beautiful forever, making it a meaningful keepsake for someone special. Perfect for customised bouquets, gift hampers, decor, or simply gifting a little happiness. \u{1F338}\u2728Perfect for: Bouquets, birthdays, anniversaries, gift hampers, return gifts, Valentine\u2019s Day & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:29Z",
    publishedAt: "2026-11-06T07:24:29Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147219519",
    shopifyId: "gid://shopify/Product/8502147219519",
    variantId: "gid://shopify/ProductVariant/44407699013695",
    handle: "flowers-bouquet-full-of-sunshine",
    name: "Bouquet Full Of Sunshine",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1999,
    originalPrice: 2500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zpc9P5wW_ZNM0MJ7TRS_2026-09-29_1.jpg?v=1793949872",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zpc9P5wW_ZNM0MJ7TRS_2026-09-29_1.jpg?v=1793949872"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "A burst of bright multicolour crochet blooms that lights up any shelf, desk or gift table. No water, no fading, just permanent sunshine.Handmade by our grandmother artisans in Surat. Great for birthdays, celebrations and cheering someone up.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:28Z",
    publishedAt: "2026-11-06T07:24:29Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8502147153983",
    shopifyId: "gid://shopify/Product/8502147153983",
    variantId: "gid://shopify/ProductVariant/44407696883775",
    handle: "keychains-graduation-chick-stick",
    name: "Graduation Chick Stick",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9sCBWpiE_F217QK1NTR_2026-09-29_1.jpg?v=1793949870",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9sCBWpiE_F217QK1NTR_2026-09-29_1.jpg?v=1793949870"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful and adorable touch to your bouquets with our Handcrafted Crochet Chick Character Stick. Featuring a cute yellow chick with tiny orange feet, a little beak, and a charming black hat, this delightful character brings a fun and cheerful vibe to any arrangement.Perfect for brightening up bouquets, hampers, and gifts, it\u2019s a unique handmade piece that adds personality to every creation. \u{1F49B}\u{1F425}\u2728Colour: Yellow, Orange & BlackPerfect for: Bouquets, hampers, birthday gifting, kids\u2019 gifts, return gifts & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:27Z",
    publishedAt: "2026-11-06T07:24:28Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147121215",
    shopifyId: "gid://shopify/Product/8502147121215",
    variantId: "gid://shopify/ProductVariant/44407696851007",
    handle: "keychains-rabbit-stick",
    name: "Rabbit Stick",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zZmaRTF5_F0WAWEBE3Q_2026-09-29_1.jpg?v=1793949870",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/zZmaRTF5_F0WAWEBE3Q_2026-09-29_1.jpg?v=1793949870"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add an adorable and playful touch to your bouquets with our Handcrafted White & Pink Bunny Stick Crochet. Featuring a cute white bunny with soft pink ear details, rosy cheeks, and charming little facial features, this piece is designed to bring an instant smile.Attached to a crochet-covered stick, it\u2019s perfect for adding a fun, personalised element to floral arrangements and gift hampers. A cute keepsake that can be treasured long after the special occasion. \u{1F430}\u{1F497}\u2728Perfect for: Cute bouquets, birthday gifts, gift hampers, kids\u2019 gifts, Easter gifting, return gifts & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-11-06T07:24:27Z",
    publishedAt: "2026-11-06T07:24:27Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8502147055679",
    shopifyId: "gid://shopify/Product/8502147055679",
    variantId: "gid://shopify/ProductVariant/44407696785471",
    handle: "flowers-dil-deewana",
    name: "Dil Deewana",
    subtitle: "Handmade Crochet Bouquets",
    category: "Bouquets",
    rawCategory: "Bouquets",
    price: 1450,
    originalPrice: 1800,
    discount: "19% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9R0JGD9n_41XM6A23OW_2026-09-29_1.jpg?v=1793949869",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9R0JGD9n_41XM6A23OW_2026-09-29_1.jpg?v=1793949869",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9R0JGD9n_6LXZTGXLNT_2026-09-29_2.jpg?v=1793949869"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "One extra-large rose, one regular rose, a heart stick and a leaf stick, for the person who makes your heart go dil deewana.Crocheted by hand by our grandmother artisans in Surat. A romantic bouquet that never wilts, perfect for anniversaries, birthdays and saying it with flowers.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bouquets"
    ],
    createdAt: "2026-11-06T07:24:25Z",
    publishedAt: "2026-11-06T07:24:26Z",
    collectionHandles: [
      "bouquets"
    ]
  },
  {
    id: "gid://shopify/Product/8473638699071",
    shopifyId: "gid://shopify/Product/8473638699071",
    variantId: "gid://shopify/ProductVariant/44296321237055",
    handle: "bags-puffy-bag-brown",
    name: "Puffy Bag (Brown)",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2100,
    originalPrice: 2650,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.32.04PM.png?v=1796367730",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.32.04PM.png?v=1796367730"
    ],
    colorSwatches: [
      "#78350F",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Brown",
    description: "Carry a little handmade artistry with the Puffy Bag (Brown). This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:12Z",
    publishedAt: "2026-11-06T07:21:47Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638666303",
    shopifyId: "gid://shopify/Product/8473638666303",
    variantId: "gid://shopify/ProductVariant/44296321204287",
    handle: "bags-puffy-bag-butter-yellow",
    name: "Puffy Bag (Butter Yellow)",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2100,
    originalPrice: 2650,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.31.42PM.png?v=1796367708",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.31.42PM.png?v=1796367708"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Carry a little handmade artistry with the Puffy Bag (Butter Yellow). This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:11Z",
    publishedAt: "2026-11-06T07:21:47Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638633535",
    shopifyId: "gid://shopify/Product/8473638633535",
    variantId: "gid://shopify/ProductVariant/44296321171519",
    handle: "bags-green-paradise",
    name: "Green Paradise",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.31.09PM.png?v=1796367676",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.31.09PM.png?v=1796367676"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Green",
    description: "Carry a little handmade artistry with the Green Paradise. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:09Z",
    publishedAt: "2026-11-06T07:21:48Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638600767",
    shopifyId: "gid://shopify/Product/8473638600767",
    variantId: "gid://shopify/ProductVariant/44296321138751",
    handle: "bags-sunflower-tote",
    name: "Sunflower Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 4e3,
    originalPrice: 5e3,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.30.37PM.png?v=1796367643",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.30.37PM.png?v=1796367643"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Carry a little handmade artistry with the Sunflower Tote. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:08Z",
    publishedAt: "2026-11-06T07:21:49Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638567999",
    shopifyId: "gid://shopify/Product/8473638567999",
    variantId: "gid://shopify/ProductVariant/44296321105983",
    handle: "bags-gulabi-bow-bag",
    name: "Gulabi Bow Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "14% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.30.06PM.png?v=1796367611",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.30.06PM.png?v=1796367611"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Carry a little handmade artistry with the Gulabi Bow Bag. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:07Z",
    publishedAt: "2026-11-06T07:21:50Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638535231",
    shopifyId: "gid://shopify/Product/8473638535231",
    variantId: "gid://shopify/ProductVariant/44296321073215",
    handle: "bags-gulab-potli",
    name: "Gulab Potli",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1750,
    originalPrice: 2200,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Ac-ED4VX_UPTLNN8ZX9_2026-09-29_3_b8eadad9-9a62-4d9e-9513-d6e62d61bcc8.jpg?v=1793949714",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Ac-ED4VX_UPTLNN8ZX9_2026-09-29_3_b8eadad9-9a62-4d9e-9513-d6e62d61bcc8.jpg?v=1793949714",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Ac-ED4VX_CVZSJ2PP1W_2026-09-29_1_55a13ba3-f7de-4182-862a-a91b3ed52c12.jpg?v=1793949714",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Ac-ED4VX_C5WEVEFNN6_2026-09-29_2_22764a3c-a00e-4a4d-9d2a-3130a5be1026.jpg?v=1793949714"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Product Name: Rose BagCategory \u2013 BagMaterial(s): yarnDimensions / Size:Color / Design / Variant:Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201DIdeal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.Why It\u2019s Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.Features / HighlightsHandmade & handcraftedDurable & long-lastingEco-friendly materialsGift-ready packaging (if applicable)Unique / personalized design options\u2022 Feature: Handmade & handcrafted\u2022 Durable & Long: lasting\u2022 Eco: friendly materials\u2022 Gift: ready packaging (if applicable)\u2022 Feature: Unique / personalized design options",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:06Z",
    publishedAt: "2026-10-27T05:19:07Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638502463",
    shopifyId: "gid://shopify/Product/8473638502463",
    variantId: "gid://shopify/ProductVariant/44296321040447",
    handle: "bags-pinteresty-bag",
    name: "Pinteresty Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1799,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_tXE_XKP7_1791261155819_undgm5akh2k0ash_2959d20c-12c3-4941-ac34-80e5f53454ac.jpg?v=1793949715",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_tXE_XKP7_1791261155819_undgm5akh2k0ash_2959d20c-12c3-4941-ac34-80e5f53454ac.jpg?v=1793949715",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_tXE_XKP7_1791261156196_ldp60s82lj8pfbr_ccba363a-ae99-4cba-b54d-c8d870c1b288.jpg?v=1793949715",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LS5walsB_74SJYTSM3L_2026-09-29_1_cb2bd8f4-c26b-41cf-9c20-cfe4effb1223.jpg?v=1793949715",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_tXE_XKP7_1791261155819_undgm5akh2k0ash.jpg?v=1793078348",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_tXE_XKP7_1791261156196_ldp60s82lj8pfbr.jpg?v=1793078348",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LS5walsB_74SJYTSM3L_2026-09-29_1.jpg?v=1793078348"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "A crochet Pinteresty bag is a trendy, aesthetic handmade accessory inspired by popular styles seen on Pinterest. It usually features soft pastel tones or earthy shades, clean patterns, and a minimalist yet eye-catching design.Often made with chunky or textured stitches, granny squares, or simple ribbed patterns, the bag has a cozy, vintage-inspired look. It may include wide shoulder straps, a slouchy tote shape, or a compact shoulder style that pairs perfectly with casual outfits.Overall, a crochet Pinteresty bag blends modern fashion with handmade charm, making it a stylish and Instagram-worthy accessory for everyday use.size \u2013 18 inches height12 inches breadth",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:04Z",
    publishedAt: "2026-10-27T05:19:05Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638469695",
    shopifyId: "gid://shopify/Product/8473638469695",
    variantId: "gid://shopify/ProductVariant/44296321007679",
    handle: "bags-pink-and-white-daisy-bag",
    name: "Pink and White Daisy Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2e3,
    originalPrice: 2500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_1hTp_npk_1791261173548_5xtx6is7uthoapc_612b556e-4a41-4058-9c98-7422e004c92a.jpg?v=1793949716",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_1hTp_npk_1791261173548_5xtx6is7uthoapc_612b556e-4a41-4058-9c98-7422e004c92a.jpg?v=1793949716",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_1hTp_npk_1791261173671_8s9r6boso9ridv2_542d17bd-526b-48fc-ac9f-82650f519950.jpg?v=1793949716",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Qtn78gFk_IV8K3E7FPL_2026-09-29_1_92128bc7-10dd-4010-a1ab-9994008bc1c7.jpg?v=1793949716",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_1hTp_npk_1791261173548_5xtx6is7uthoapc.jpg?v=1793078347",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_1hTp_npk_1791261173671_8s9r6boso9ridv2.jpg?v=1793078347",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Qtn78gFk_IV8K3E7FPL_2026-09-29_1.jpg?v=1793078346"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Product Name: Pink and White Daisy BagCategory \u2013 Crochet BagMaterial(s): yarnDimensions / Size:Color / Design / Variant:Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201DIdeal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.Why It\u2019s Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.Features / HighlightsHandmade & handcraftedDurable & long-lastingEco-friendly materialsGift-ready packaging (if applicable)Unique / personalized design options\u2022 Product Name: Pink and White Daisy Bag\u2022 Feature: Category \u2013 Crochet Bag\u2022 Material(S): yarn\u2022 Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201D\u2022 Ideal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.\u2022 Why It\u2019S Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.\u2022 Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.\u2022 Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:03Z",
    publishedAt: "2026-10-27T05:19:04Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638436927",
    shopifyId: "gid://shopify/Product/8473638436927",
    variantId: "gid://shopify/ProductVariant/44296320974911",
    handle: "bags-ocean-themed-checkered-bag",
    name: "Ocean Themed Checkered Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 3200,
    originalPrice: 4e3,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_RU2UOAWGB5_2026-09-29_1_c481044d-043b-48a8-89b2-52e8861159b6.jpg?v=1793949717",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_RU2UOAWGB5_2026-09-29_1_c481044d-043b-48a8-89b2-52e8861159b6.jpg?v=1793949717",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_LWI8B0TEQ6_2026-09-29_2_6dabfb61-454a-4c8e-8b71-66e284ac70f5.jpg?v=1793949717",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_RU2UOAWGB5_2026-09-29_1.jpg?v=1793078345",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/AUjBoWVZ_LWI8B0TEQ6_2026-09-29_2.jpg?v=1793078345"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "A little piece of the ocean, made to carry your everyday essentials. \u{1F499}Our Ocean Checkered Crochet Bag blends a playful checkered pattern with refreshing ocean-inspired shades, creating a statement accessory that feels both fun and effortlessly stylish. Handmade with love, this crochet bag is lightweight, versatile, and perfect for adding a pop of colour to your everyday outfits.Whether you\u2019re heading out for coffee, meeting friends, or spending a day by the beach, this bag is made to go wherever you do.Details:Handmade crochet bagOcean-inspired checkered designLightweight and easy to carryPerfect for everyday useSpacious enough for your daily essentials\u2022 Feature: Handmade crochet bag\u2022 Ocean: inspired checkered design\u2022 Feature: Lightweight and easy to carry\u2022 Feature: Perfect for everyday use\u2022 Feature: Spacious enough for your daily essentials",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:19:01Z",
    publishedAt: "2026-10-27T05:19:02Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638404159",
    shopifyId: "gid://shopify/Product/8473638404159",
    variantId: "gid://shopify/ProductVariant/44296320942143",
    handle: "bags-black-and-white-crochet-boho-sling-bag",
    name: "Black White Crochet Boho Sling Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2100,
    originalPrice: 2650,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_OIMS2L526W_2026-09-29_1_77e00632-287b-45a9-8713-21ce83e57abe.jpg?v=1793949718",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_OIMS2L526W_2026-09-29_1_77e00632-287b-45a9-8713-21ce83e57abe.jpg?v=1793949718",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_GQDMPESVBG_2026-09-29_2_f583923a-4fbb-4d31-a112-6c96c4a96366.jpg?v=1793949718",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_82ZRFM254U_2026-09-29_3_da0d26eb-5673-46e4-9cfd-521bd9be52ad.jpg?v=1793949718",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_H2X53YQ3G1_2026-09-29_4_de6429c6-ed97-40d9-9a13-5d4de2b1e1c3.jpg?v=1793949717",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_OIMS2L526W_2026-09-29_1.jpg?v=1793078343",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_GQDMPESVBG_2026-09-29_2.jpg?v=1793078343",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_82ZRFM254U_2026-09-29_3.jpg?v=1793078343",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dV8zXBnX_H2X53YQ3G1_2026-09-29_4.jpg?v=1793078343"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "White",
    description: "ffortlessly boho, endlessly versatile.Our Black & White Crochet Boho Sling Bag is a timeless handmade accessory designed to add a touch of effortless charm to any outfit. Featuring a classic black-and-white palette and a relaxed boho-inspired design, it\u2019s the perfect blend of everyday functionality and artisanal beauty.With a 26-inch size, this lightweight sling bag is easy to carry and spacious enough for your everyday essentials. Pair it with casual denim, flowy dresses, or your favourite summer outfit\u2014it\u2019s a statement piece that goes with just about everything.Details:Handmade crochet sling bagClassic black-and-white colour paletteBoho-inspired design26 inches in sizeLightweight and comfortable to carryPerfect for everyday outings and casual occasions\u2022 Feature: Handmade crochet sling bag\u2022 Classic Black: and-white colour palette\u2022 Boho: inspired design\u2022 Feature: 26 inches in size\u2022 Feature: Lightweight and comfortable to carry\u2022 Feature: Perfect for everyday outings and casual occasions",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:59Z",
    publishedAt: "2026-10-27T05:19:01Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638371391",
    shopifyId: "gid://shopify/Product/8473638371391",
    variantId: "gid://shopify/ProductVariant/44296320909375",
    handle: "bags-whimsical-crochet-bag",
    name: "Whimsical Crochet Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2400,
    originalPrice: 3e3,
    discount: "20% OFF",
    badge: "17% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.28.53PM.png?v=1796367538",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.28.53PM.png?v=1796367538"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Carry a little handmade artistry with the Whimsical Crochet Bag. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:58Z",
    publishedAt: "2026-11-06T07:21:55Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638338623",
    shopifyId: "gid://shopify/Product/8473638338623",
    variantId: "gid://shopify/ProductVariant/44296320876607",
    handle: "bags-pink-fairytale-crochet-bag",
    name: "Pink Fairytale Crochet Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1879,
    originalPrice: 2350,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/hrIWJxV0_F79M66PEOQ_2026-09-29_1_ae88c773-afb1-4311-9104-9bda8a2089fb.jpg?v=1793949719",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/hrIWJxV0_F79M66PEOQ_2026-09-29_1_ae88c773-afb1-4311-9104-9bda8a2089fb.jpg?v=1793949719",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/hrIWJxV0_KN6YMR730C_2026-09-29_2_771beeb8-3c0c-4016-aac0-9a4308ec6927.jpg?v=1793949719",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/hrIWJxV0_F79M66PEOQ_2026-09-29_1.jpg?v=1793078341",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/hrIWJxV0_KN6YMR730C_2026-09-29_2.jpg?v=1793078341"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "A cute and feminine handmade pink crochet sling bag featuring delicate ribbon bows and a comfortable crochet strap. Lightweight, stylish, and perfect for everyday outings, brunch dates, shopping, or gifting.Size: 16\u201D Height \xD7 14\u201D BreadthMaterial: CrochetColour: Pink",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:57Z",
    publishedAt: "2026-10-27T05:18:58Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638305855",
    shopifyId: "gid://shopify/Product/8473638305855",
    variantId: "gid://shopify/ProductVariant/44296320843839",
    handle: "bags-sunflower-potli-crochet",
    name: "Sunflower Potli Crochet",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1900,
    originalPrice: 2400,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_3TNMZBM166_2026-09-29_1_c05a608f-9693-4e83-958b-f353a48288d3.jpg?v=1793949720",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_3TNMZBM166_2026-09-29_1_c05a608f-9693-4e83-958b-f353a48288d3.jpg?v=1793949720",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_9PC0EUHCYP_2026-09-29_2_d7d43cb9-5d03-4835-bcfd-439dd06240b2.jpg?v=1793949720",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_3TNMZBM166_2026-09-29_1.jpg?v=1793078339",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/e3wpWmZB_9PC0EUHCYP_2026-09-29_2.jpg?v=1793078339"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Celebrate tradition with a handcrafted touch through our Handmade Sunflower Crochet Potli. Inspired by the timeless elegance of Indian potli bags, this beautifully crocheted accessory combines traditional charm with modern craftsmanship. The vibrant sunflower design adds a cheerful, graceful element, making it the perfect companion for weddings, festivals, poojas, haldi functions, mehendi ceremonies, or ethnic celebrations.Lovingly handmade using premium-quality yarn, this potli is lightweight, durable, and spacious enough to carry your essentials like your phone, wallet, keys, and makeup. Pair it with a saree, lehenga, kurta, or any ethnic outfit to complete your look with a unique handmade statement.Features:\u{1F33B} Handcrafted sunflower crochet design\u{1F9F6} Made with premium-quality yarnTraditional Indian potli style\u2728 Lightweight, durable & reusable\u{1F4F1} Spacious enough for everyday essentials\u{1F381} A thoughtful gift for weddings, festivals, bridesmaids, and loved ones\u2022 Feature: \u{1F33B} Handcrafted sunflower crochet design\u2022 \u{1F9F6} Made With Premium: quality yarn\u2022 Feature: Traditional Indian potli style\u2022 Feature: \u2728 Lightweight, durable & reusable\u2022 Feature: \u{1F4F1} Spacious enough for everyday essentials\u2022 Feature: \u{1F381} A thoughtful gift for weddings, festivals, bridesmaids, and loved ones",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:55Z",
    publishedAt: "2026-10-27T05:18:56Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638273087",
    shopifyId: "gid://shopify/Product/8473638273087",
    variantId: "gid://shopify/ProductVariant/44296320811071",
    handle: "bags-blue-sunflower-valley-crochet-bag",
    name: "Blue Sunflower Valley Crochet Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "22% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.27.57PM.png?v=1796367484",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.27.57PM.png?v=1796367484"
    ],
    colorSwatches: [
      "#F7BE44",
      "#BAE6FD"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Carry a little handmade artistry with the Blue Sunflower Valley Crochet Bag. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:54Z",
    publishedAt: "2026-11-06T07:21:57Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638240319",
    shopifyId: "gid://shopify/Product/8473638240319",
    variantId: "gid://shopify/ProductVariant/44296320778303",
    handle: "bags-purple-ocean-mermaid-bag",
    name: "Purple Ocean Mermaid Bag",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2500,
    originalPrice: 3150,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/0JcQIGn1_S18LS0OGTB_2026-09-29_1_cc20d1b6-3be5-4936-8213-fc387548ff8b.jpg?v=1793949722",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/0JcQIGn1_S18LS0OGTB_2026-09-29_1_cc20d1b6-3be5-4936-8213-fc387548ff8b.jpg?v=1793949722",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/0JcQIGn1_GB1RTX95PG_2026-09-29_2_851dcd6f-9f4c-4106-9446-171b4a872900.jpg?v=1793949722",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/0JcQIGn1_S18LS0OGTB_2026-09-29_1.jpg?v=1793078336",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/0JcQIGn1_GB1RTX95PG_2026-09-29_2.jpg?v=1793078336"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#BAE6FD"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Purple Ocean Mermaid Crochet Bag \u{1F9DC}\u200D\u2640\uFE0F\u{1F49C}\u{1F30A}Dive into a world of dreamy colours with our Purple Ocean Mermaid Crochet Bag \u2014a whimsical handmade accessory inspired by the magic of the ocean and the beauty of mermaid dreams.With its enchanting purple tones and playful, ocean-inspired charm, this crochet bag is perfect for adding a touch of fantasy and personality to your everyday outfits. Spacious enough for your essentials and easy to carry, it\u2019s a statement piece made for those who love accessories that are as unique as they are.Details:Handmade crochet bagDreamy purple and ocean-inspired designMermaid-inspired aestheticLightweight and easy to carryPerfect for everyday outings and special occasions\u2022 Feature: Handmade crochet bag\u2022 Dreamy Purple And Ocean: inspired design\u2022 Mermaid: inspired aesthetic\u2022 Feature: Lightweight and easy to carry\u2022 Feature: Perfect for everyday outings and special occasions",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:53Z",
    publishedAt: "2026-10-27T05:18:54Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638207551",
    shopifyId: "gid://shopify/Product/8473638207551",
    variantId: "gid://shopify/ProductVariant/44296320745535",
    handle: "bags-ocean-bloom-crochet-tote",
    name: "Ocean Bloom Crochet Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1980,
    originalPrice: 2500,
    discount: "21% OFF",
    badge: "32% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.27.12PM.png?v=1796367437",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.27.12PM.png?v=1796367437"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Carry a little handmade artistry with the Ocean Bloom Crochet Tote. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:51Z",
    publishedAt: "2026-11-06T07:21:59Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638174783",
    shopifyId: "gid://shopify/Product/8473638174783",
    variantId: "gid://shopify/ProductVariant/44296320712767",
    handle: "bags-pink-daisies-crochet-tote",
    name: "Pink Daisies Crochet Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1990,
    originalPrice: 2500,
    discount: "20% OFF",
    badge: "29% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.26.49PM.png?v=1796367415",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.26.49PM.png?v=1796367415"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Carry a little handmade artistry with the Pink Daisies Crochet Tote. This crochet bag brings visible stitch texture and a distinctive crafted look to everyday styling, outings and gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:50Z",
    publishedAt: "2026-11-06T07:22:00Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638142015",
    shopifyId: "gid://shopify/Product/8473638142015",
    variantId: "gid://shopify/ProductVariant/44296320679999",
    handle: "bags-boho-sunflower-crochet-tote",
    name: "Boho Sunflower Crochet Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 2200,
    originalPrice: 2800,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dzgJ9mNa_NBQEGQ2IUZ_2026-09-29_1_9c018278-b57d-445b-ac2e-521e1ab8daef.jpg?v=1793949724",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dzgJ9mNa_NBQEGQ2IUZ_2026-09-29_1_9c018278-b57d-445b-ac2e-521e1ab8daef.jpg?v=1793949724",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ow9KfW4c_1791261176112_undrvzfqesf2o0a_84778e1f-ba80-4f76-be18-caf3be3a9d21.jpg?v=1793949724",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ow9KfW4c_1791261176704_n1xcs53r7y65dil_5569359d-5f8d-4f7c-87c0-9af081d777d4.jpg?v=1793949724",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dzgJ9mNa_NBQEGQ2IUZ_2026-09-29_1.jpg?v=1793078332",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ow9KfW4c_1791261176112_undrvzfqesf2o0a.jpg?v=1793078333",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ow9KfW4c_1791261176704_n1xcs53r7y65dil.jpg?v=1793078333"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Bring a little sunshine wherever you go with this handmade crochet beach tote bag, crafted in a dreamy powder-blue shade and finished with delicate cream-and-pink daisy flowers. Its textured crochet pattern and floral detailing give it a relaxed, beachy, boho-inspired aesthetic that\u2019s perfect for summer days, beach trips, vacations, and everyday outings.Lightweight yet spacious enough for your essentials, this crochet tote bag is an effortless addition to your summer wardrobe and makes a beautiful statement piece for anyone who loves handmade accessories.Details:\u{1F33C} Handmade crochet tote bag\u{1FA75} Soft blue with daisy flower detailing\u{1F3D6}\uFE0F Perfect beach bag & summer tote\u{1F338} Boho, floral & beach-inspired design\u{1F4CF} Total Height: 14 inches\u{1F4D0} Breadth: 8 inches\u{1F381} Great for gifting & everyday usePerfect for: Beach days, vacations, brunches, summer outings, farmers\u2019 markets, and adding a playful handmade touch to your everyday look.\u2022 Feature: \u{1F33C} Handmade crochet tote bag\u2022 Feature: \u{1FA75} Soft blue with daisy flower detailing\u2022 Feature: \u{1F3D6}\uFE0F Perfect beach bag & summer tote\u2022 \u{1F338} Boho, Floral & Beach: inspired design\u2022 \u{1F4CF} Total Height: 14 inches\u2022 \u{1F4D0} Breadth: 8 inches\u2022 Feature: \u{1F381} Great for gifting & everyday use",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:49Z",
    publishedAt: "2026-10-27T05:18:50Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638109247",
    shopifyId: "gid://shopify/Product/8473638109247",
    variantId: "gid://shopify/ProductVariant/44296320647231",
    handle: "bags-blue-daisy-tote",
    name: "Blue Daisy Tote",
    subtitle: "Handmade Crochet Bags",
    category: "Bags",
    rawCategory: "Bags",
    price: 1800,
    originalPrice: 2250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/y12idilA_TL8M5CXLZT_2026-09-29_1_be4efa1b-d9f3-4359-83f7-13a360956c82.jpg?v=1793949725",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/y12idilA_TL8M5CXLZT_2026-09-29_1_be4efa1b-d9f3-4359-83f7-13a360956c82.jpg?v=1793949725",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__s4EYMjW_1791261175302_gf0hgngr2qf7xx0_ec0964c6-7d75-43cf-9d67-aaef8b426210.jpg?v=1793949725",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__s4EYMjW_1791261175407_iud6c5vtahfi0d3_d19dcb3c-3c92-484f-b0f5-222dad16d457.jpg?v=1793949726",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__s4EYMjW_1791261175302_gf0hgngr2qf7xx0.jpg?v=1793078331",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__s4EYMjW_1791261175407_iud6c5vtahfi0d3.jpg?v=1793078332",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/y12idilA_TL8M5CXLZT_2026-09-29_1.jpg?v=1793078331"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Bring a little sunshine wherever you go with this handmade crochet beach tote bag, crafted in a dreamy powder-blue shade and finished with delicate cream-and-pink daisy flowers. Its textured crochet pattern and floral detailing give it a relaxed, beachy, boho-inspired aesthetic that\u2019s perfect for summer days, beach trips, vacations, and everyday outings.Lightweight yet spacious enough for your essentials, this crochet tote bag is an effortless addition to your summer wardrobe and makes a beautiful statement piece for anyone who loves handmade accessories.Details:\u{1F33C} Handmade crochet tote bag\u{1FA75} Soft blue with daisy flower detailing\u{1F3D6}\uFE0F Perfect beach bag & summer tote\u{1F338} Boho, floral & beach-inspired design\u{1F4CF} Total Height: 14 inches\u{1F4D0} Breadth: 8 inches\u{1F381} Great for gifting & everyday usePerfect for: Beach days, vacations, brunches, summer outings, farmers\u2019 markets, and adding a playful handmade touch to your everyday look.\u2022 Feature: \u{1F33C} Handmade crochet tote bag\u2022 Feature: \u{1FA75} Soft blue with daisy flower detailing\u2022 Feature: \u{1F3D6}\uFE0F Perfect beach bag & summer tote\u2022 \u{1F338} Boho, Floral & Beach: inspired design\u2022 \u{1F4CF} Total Height: 14 inches\u2022 \u{1F4D0} Breadth: 8 inches\u2022 Feature: \u{1F381} Great for gifting & everyday use",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-bags"
    ],
    createdAt: "2026-10-27T05:18:47Z",
    publishedAt: "2026-10-27T05:18:48Z",
    collectionHandles: [
      "bags"
    ]
  },
  {
    id: "gid://shopify/Product/8473638076479",
    shopifyId: "gid://shopify/Product/8473638076479",
    variantId: "gid://shopify/ProductVariant/44296320614463",
    handle: "accessories-blue-daisy-stud",
    name: "Blue Daisy Stud",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.39.50PM.png?v=1796368197",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.39.50PM.png?v=1796368197"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Add a playful, handmade accent to your accessories with the Blue Daisy Stud. These crochet earrings bring a colourful crafted detail to everyday styling or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings"
    ],
    createdAt: "2026-10-27T05:18:46Z",
    publishedAt: "2026-11-06T07:22:02Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473638043711",
    shopifyId: "gid://shopify/Product/8473638043711",
    variantId: "gid://shopify/ProductVariant/44296320581695",
    handle: "accessories-daisy-stud",
    name: "Daisy Stud",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.39.31PM.png?v=1796368177",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.39.31PM.png?v=1796368177"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful, handmade accent to your accessories with the Daisy Stud. These crochet earrings bring a colourful crafted detail to everyday styling or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings"
    ],
    createdAt: "2026-10-27T05:18:44Z",
    publishedAt: "2026-11-06T07:22:03Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473638010943",
    shopifyId: "gid://shopify/Product/8473638010943",
    variantId: "gid://shopify/ProductVariant/44296320548927",
    handle: "accessories-tulip-earrings",
    name: "Tulip Earrings",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.38.40PM.png?v=1796368127",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.38.40PM.png?v=1796368127"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful, handmade accent to your accessories with the Tulip Earrings. These crochet earrings bring a colourful crafted detail to everyday styling or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings"
    ],
    createdAt: "2026-10-27T05:18:43Z",
    publishedAt: "2026-11-06T07:22:04Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637945407",
    shopifyId: "gid://shopify/Product/8473637945407",
    variantId: "gid://shopify/ProductVariant/44296320024639",
    handle: "accessories-sunflower-crochet-studs",
    name: "Sunflower Crochet Studs",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZcSq34ih_I5UGH5S65P_2026-09-29_1_2f7362ab-1d4e-444e-93ff-0b9ab21a63e5.jpg?v=1793949728",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZcSq34ih_I5UGH5S65P_2026-09-29_1_2f7362ab-1d4e-444e-93ff-0b9ab21a63e5.jpg?v=1793949728",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZcSq34ih_S9UM6A6EG4_2026-09-29_2_a03084bc-fcd5-4fd1-9117-9b6c50b18805.jpg?v=1793949728",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZcSq34ih_I5UGH5S65P_2026-09-29_1.jpg?v=1793078325",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ZcSq34ih_S9UM6A6EG4_2026-09-29_2.jpg?v=1793078325"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Sunflower Crochet Earrings \u2014 Handmade with LoveBright, cheerful, and full of sunshine \u2014 these Sunflower Crochet earrings are handmade stitch by stitch by our grandmother artisans. Inspired by fields of blooming sunflowers, they add a warm, playful touch to any outfit, perfect for brightening up your everyday look or standing out at a festive gathering.Perfect for:\u2600\uFE0F Everyday, effortless styling\u{1F381} Gifting to someone who loves bright, joyful pieces\u{1F458} Pairing with ethnic wear or summer outfitsBecause a little sunshine goes a long way. \u{1F49B}\u{1F4CF} Size: 2 inches\u{1F9F6} Material: Handcrafted crochet with hypoallergenic stud backing\u{1F3A8} Color: Sunflower yellow with brown center\u{1F9FC} Care: Keep away from water, store flat to maintain shape\u2022 Feature: Description\u2022 Feature: Sunflower Crochet Earrings \u2014 Handmade with Love\u2022 Feature: Bright, cheerful, and full of sunshine \u2014 these Sunflower Crochet earrings are handmade stitch by stitch by our grandmother artisans. Inspired by fields of blooming sunflowers, they add a warm, playful touch to any outfit, perfect for brightening up your everyday look or standing out at a festive gathering.\u2022 Feature: \u2600\uFE0F Everyday, effortless styling\u2022 Feature: \u{1F381} Gifting to someone who loves bright, joyful pieces\u2022 Feature: \u{1F458} Pairing with ethnic wear or summer outfits\u2022 Feature: Because a little sunshine goes a long way. \u{1F49B}\u2022 \u{1F4CF} Size: 2 inches\u2022 \u{1F9F6} Material: Handcrafted crochet with hypoallergenic stud backing\u2022 \u{1F3A8} Color: Sunflower yellow with brown center\u2022 \u{1F9FC} Care: Keep away from water, store flat to maintain shape",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:42Z",
    publishedAt: "2026-11-06T07:22:04Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637912639",
    shopifyId: "gid://shopify/Product/8473637912639",
    variantId: "gid://shopify/ProductVariant/44296319991871",
    handle: "accessories-burger-crochet-earring",
    name: "Burger Crochet Earring",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fz8dOgxv_0EC00BGBHN_2026-09-29_2_0be700d0-1216-4829-8011-a70e6926de11.jpg?v=1793949729",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fz8dOgxv_0EC00BGBHN_2026-09-29_2_0be700d0-1216-4829-8011-a70e6926de11.jpg?v=1793949729",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fz8dOgxv_3AO4B78QSO_2026-09-29_1_48bd63b1-f73c-4eed-b292-5ae535e07f4d.jpg?v=1793949729",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fz8dOgxv_3AO4B78QSO_2026-09-29_1.jpg?v=1793078324",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fz8dOgxv_0EC00BGBHN_2026-09-29_2.jpg?v=1793078324"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u{1F354} Burger Crochet Earrings \u2014 Handmade with LoveFun, quirky, and impossible to miss \u2014 these Burger Crochet earrings are handmade stitch by stitch by our grandmother artisans. A playful little snack for your ears, perfect for anyone who loves statement pieces with personality and a bit of humor.Perfect for:\u{1F60B} Adding a fun, quirky touch to any outfit\u{1F381} Gifting to someone with a playful sense of style\u{1F389} Standing out at casual outings, college days, or partiesBecause good style should never take itself too seriously. \u{1F35F}\u{1F4CF} Size: 2 inches\u{1F9F6} Material: Handcrafted crochet with hypoallergenic stud backing\u{1F3A8} Color: Multi-tone \u2014 bun, patty, lettuce, and cheese detailing\u{1F9FC} Care: Keep away from water, store flat to maintain shape\u2022 \u{1F4CF} Size: 2 inches\u2022 \u{1F9F6} Material: Handcrafted crochet with hypoallergenic stud backing\u2022 \u{1F3A8} Color: Multi-tone \u2014 bun, patty, lettuce, and cheese detailing\u2022 \u{1F9FC} Care: Keep away from water, store flat to maintain shape",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:40Z",
    publishedAt: "2026-11-06T07:22:05Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637847103",
    shopifyId: "gid://shopify/Product/8473637847103",
    variantId: "gid://shopify/ProductVariant/44296319926335",
    handle: "accessories-strawberry-crochet-earring",
    name: "Strawberry Crochet Earring",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/5DxFx050_Y5VA09AQPJ_2026-09-29_1_b35e4a5b-d559-4e77-8d92-87bdce30e000.jpg?v=1793949731",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/5DxFx050_Y5VA09AQPJ_2026-09-29_1_b35e4a5b-d559-4e77-8d92-87bdce30e000.jpg?v=1793949731",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/5DxFx050_9XBW33X6I8_2026-09-29_2_990826ef-93a5-4f74-a6bb-3e47a276f91d.jpg?v=1793949732",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/5DxFx050_Y5VA09AQPJ_2026-09-29_1.jpg?v=1793078321",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/5DxFx050_9XBW33X6I8_2026-09-29_2.jpg?v=1793078321"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u{1F353} Strawberry Crochet Earrings \u2014 Handmade with LoveSweet, juicy, and full of charm \u2014 these Strawberry Crochet earrings are handmade stitch by stitch by our grandmother artisans. A cute little reminder of summer picnics and berry-sweet moments, perfect for adding a fun pop of color to your everyday style.Perfect for:\u{1F353} Everyday, effortless styling\u{1F381} Gifting to someone who loves cute, playful pieces\u{1F389} Pairing with casual outfits or summer looksBecause sweetness looks good on everyone. \u{1F495}\u{1F4CF} Size: 2 inches\u{1F9F6} Material: Handcrafted crochet with hypoallergenic stud backing\u{1F3A8} Color: Red with green leaf detailing and seed texture\u{1F9FC} Care: Keep away from water, store flat to maintain shape",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:37Z",
    publishedAt: "2026-11-06T07:22:08Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637814335",
    shopifyId: "gid://shopify/Product/8473637814335",
    variantId: "gid://shopify/ProductVariant/44296319893567",
    handle: "accessories-avo-love-drop-earrings",
    name: "Avo-Love Drop Earrings",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 600,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Xog5wwRN_ISRMJ4UNNE_2026-09-29_2_77549013-92b9-4458-906a-c8dbd2253f62.jpg?v=1793949733",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Xog5wwRN_ISRMJ4UNNE_2026-09-29_2_77549013-92b9-4458-906a-c8dbd2253f62.jpg?v=1793949733",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Xog5wwRN_O4ZH9AU2GT_2026-09-29_1_1c10c192-0575-4cd9-abfa-09fab904f39e.jpg?v=1793949732"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Handcrafted with care and woven to perfection. These lightweight avocado crochet drops bring a soft, botanical charm and an effortless touch of artisanal elegance to your everyday look.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:36Z",
    publishedAt: "2026-11-06T07:22:09Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637781567",
    shopifyId: "gid://shopify/Product/8473637781567",
    variantId: "gid://shopify/ProductVariant/44296319860799",
    handle: "accessories-pink-cherry-blossom-studs",
    name: "Pink Cherry Blossom Studs",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EHPQgt38_HRLWJYWEYV_2026-09-29_1_420b8634-c38c-4da4-ac40-52cbfceed55f.jpg?v=1793949733",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EHPQgt38_HRLWJYWEYV_2026-09-29_1_420b8634-c38c-4da4-ac40-52cbfceed55f.jpg?v=1793949733",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EHPQgt38_DZCV6LRTIR_2026-09-29_3_5945aee5-916e-4be7-84f3-a0f61e7557ca.jpg?v=1793949733",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iIUh8orD_5OFT2EFWK3_2026-09-29_1.jpg?v=1793949733",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iIUh8orD_1H67XH0L0X_2026-09-29_2.jpg?v=1793949733",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EHPQgt38_HRLWJYWEYV_2026-09-29_1.jpg?v=1793078318",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EHPQgt38_DZCV6LRTIR_2026-09-29_3.jpg?v=1793078318"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Delicate, lightweight, and full of floral charm. Hand-woven with soft pink yarn and finished with two-tone embroidered accents, these handcrafted flower studs bring a subtle pop of color and feminine elegance to your everyday style.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:35Z",
    publishedAt: "2026-11-06T07:22:10Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637748799",
    shopifyId: "gid://shopify/Product/8473637748799",
    variantId: "gid://shopify/ProductVariant/44296319828031",
    handle: "accessories-watermelon-studs",
    name: "Watermelon Studs",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9nGs_75_QE3I0ORJVX_2026-09-29_1_d195929d-4c1b-4986-9d4e-d45aced031ed.jpg?v=1793949734",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9nGs_75_QE3I0ORJVX_2026-09-29_1_d195929d-4c1b-4986-9d4e-d45aced031ed.jpg?v=1793949734",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9nGs_75_LTXSDME7D2_2026-09-29_2_0ced5d2b-39a4-4701-8cea-8b66800b4be0.jpg?v=1793949734",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9nGs_75_QE3I0ORJVX_2026-09-29_1.jpg?v=1793078317",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/9nGs_75_LTXSDME7D2_2026-09-29_2.jpg?v=1793078316"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "A sweet slice of summer for your ears! Intricately hand-woven with vivid yarn, these lightweight watermelon studs bring a cheerful, eye-catching pop of color to any casual look. Optio",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-earrings",
      "subtype-jewellery"
    ],
    createdAt: "2026-10-27T05:18:33Z",
    publishedAt: "2026-11-06T07:22:11Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637716031",
    shopifyId: "gid://shopify/Product/8473637716031",
    variantId: "gid://shopify/ProductVariant/44296319795263",
    handle: "accessories-beachy-bandana",
    name: "Beachy Bandana",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 599,
    originalPrice: 720,
    discount: "17% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/faDYaeNy_E6BP2V7QX3_2026-09-29_1_aebf73f9-2b39-47b9-9daa-f3b1703e5452.jpg?v=1793949736",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/faDYaeNy_E6BP2V7QX3_2026-09-29_1_aebf73f9-2b39-47b9-9daa-f3b1703e5452.jpg?v=1793949736",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/faDYaeNy_Y1PAO6X81D_2026-09-29_2_95c3a7a1-e697-46aa-af2c-1b5e9369e3aa.jpg?v=1793949736",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/faDYaeNy_E6BP2V7QX3_2026-09-29_1.jpg?v=1793078316",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/faDYaeNy_Y1PAO6X81D_2026-09-29_2.jpg?v=1793078315"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "100% cotton yarn\u2022Hand-crocheted with care\u2022Soft, breathable & lightweight\u2022Comfortable fit for all-day wear\u2022Versatile styling (head / waist / accessory)\u2022Unique handmade finish (no two pieces exactly the same)",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-bandanas"
    ],
    createdAt: "2026-10-27T05:18:32Z",
    publishedAt: "2026-11-06T07:22:12Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637683263",
    shopifyId: "gid://shopify/Product/8473637683263",
    variantId: "gid://shopify/ProductVariant/44296319762495",
    handle: "accessories-floral-bandana",
    name: "Floral Bandana",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 599,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_6KK2TPM7UC_2026-09-29_1_842962db-9617-4ae1-a809-49f5b14bdccb.jpg?v=1793949737",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_6KK2TPM7UC_2026-09-29_1_842962db-9617-4ae1-a809-49f5b14bdccb.jpg?v=1793949737",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_M3VU9Z6NXU_2026-09-29_2_8803a8b0-245a-411a-b24e-3b0be8987d34.jpg?v=1793949737",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_TAZQ4V1SEO_2026-09-29_3_8a5f01a9-f668-4533-9652-e9ff36e5279f.jpg?v=1793949737",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_6KK2TPM7UC_2026-09-29_1.jpg?v=1793078314",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_M3VU9Z6NXU_2026-09-29_2.jpg?v=1793078314",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/sHgujQoQ_TAZQ4V1SEO_2026-09-29_3.jpg?v=1793078314"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "100% cotton yarn\u2022Hand-crocheted with care\u2022Soft, breathable & lightweight\u2022Comfortable fit for all-day wear\u2022Versatile styling (head / waist / accessory)\u2022Unique handmade finish (no two pieces exactly the same)",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-bandanas"
    ],
    createdAt: "2026-10-27T05:18:31Z",
    publishedAt: "2026-10-27T05:18:31Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637650495",
    shopifyId: "gid://shopify/Product/8473637650495",
    variantId: "gid://shopify/ProductVariant/44296319729727",
    handle: "accessories-red-bandana",
    name: "Red Bandana",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 1200,
    originalPrice: 1500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_M0CTB3D0IT_2026-09-29_1_ca74d5a6-2804-4921-9b42-32e9cb95745b.jpg?v=1793949739",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_M0CTB3D0IT_2026-09-29_1_ca74d5a6-2804-4921-9b42-32e9cb95745b.jpg?v=1793949739",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_65SQS9EEOK_2026-09-29_2_5d109fc5-6079-44e3-a1fd-40887e2858cb.jpg?v=1793949739",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_F1A2I369V8_2026-09-29_3_1af02beb-0eb9-49d0-95bc-c7bc7c4da8e1.jpg?v=1793949739",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_J43J9083JY_2026-09-29_4_9981335a-a4e5-427b-9383-cdb881f5692b.jpg?v=1793949738",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_M0CTB3D0IT_2026-09-29_1.jpg?v=1793078313",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_65SQS9EEOK_2026-09-29_2.jpg?v=1793078313",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_F1A2I369V8_2026-09-29_3.jpg?v=1793078314",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/jFCg4oKG_J43J9083JY_2026-09-29_4.jpg?v=1793078313"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Maroon",
    description: "100% cotton yarn\u2022Hand-crocheted with care\u2022Soft, breathable & lightweight\u2022Comfortable fit for all-day wear\u2022Versatile styling (head / waist / accessory)\u2022Unique handmade finish (no two pieces exactly the same)",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-bandanas"
    ],
    createdAt: "2026-10-27T05:18:30Z",
    publishedAt: "2026-10-27T05:18:30Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637617727",
    shopifyId: "gid://shopify/Product/8473637617727",
    variantId: "gid://shopify/ProductVariant/44296319696959",
    handle: "accessories-mini-puffy-flower-clip-pink",
    name: "Mini Puffy Flower Clip Pink",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 270,
    originalPrice: 340,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xI4IYiMh_JZD0UD4WW7_2026-09-29_1.jpg?v=1793949739",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/xI4IYiMh_JZD0UD4WW7_2026-09-29_1.jpg?v=1793949739"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a soft and playful touch to your hairstyle with our Handcrafted Pink Puffy Flower Crochet Clip. Featuring a fluffy pink flower with a charming pastel centre, this clip is lightweight, cute, and perfect for adding a subtle floral accent to your everyday look. \u{1FA77}\u{1F338}\u2728Colour: PinkPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:29Z",
    publishedAt: "2026-11-06T07:22:16Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637584959",
    shopifyId: "gid://shopify/Product/8473637584959",
    variantId: "gid://shopify/ProductVariant/44296319664191",
    handle: "accessories-mini-puffy-flower-clip-lavender",
    name: "Mini Puffy Flower Lavender",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 270,
    originalPrice: 340,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/A57G3w5e_DN4HH0SSCS_2026-09-29_1.jpg?v=1793949740",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/A57G3w5e_DN4HH0SSCS_2026-09-29_1.jpg?v=1793949740",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_noqOxLpE_1791261164572_3kwncx7ksl5sbq2.jpg?v=1793949741",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_noqOxLpE_1791261164616_i8q1oo49q2z8o7y.jpg?v=1793949741"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Add a soft and dreamy touch to your hairstyle with our Handcrafted Lavender Puffy Flower Crochet Clip. Featuring a fluffy lavender flower with a charming pastel centre, this clip is lightweight, cute, and perfect for adding a delicate floral accent to your everyday look. \u{1F49C}\u{1F338}\u2728Colour: LavenderPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:28Z",
    publishedAt: "2026-11-06T07:22:17Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637552191",
    shopifyId: "gid://shopify/Product/8473637552191",
    variantId: "gid://shopify/ProductVariant/44296319631423",
    handle: "accessories-mini-puffy-flower-clip-butter-yellow",
    name: "Mini Puffy Flower Butter Yellow",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 270,
    originalPrice: 340,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DpD54kl2_X61NNVXFCD_2026-09-29_1.jpg?v=1793949741",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/DpD54kl2_X61NNVXFCD_2026-09-29_1.jpg?v=1793949741"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Add a soft and cheerful touch to your hairstyle with our Handcrafted Butter Yellow Puffy Flower Crochet Clip. Featuring a fluffy butter yellow flower with a charming pastel centre, this lightweight clip adds a sweet and playful floral accent to any look. \u{1F33C}\u2728Colour: Butter YellowPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:27Z",
    publishedAt: "2026-11-06T07:22:18Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637519423",
    shopifyId: "gid://shopify/Product/8473637519423",
    variantId: "gid://shopify/ProductVariant/44296319598655",
    handle: "accessories-double-puffy-flower-clip-pink",
    name: "Double Puffy Flower Clip (Pink)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5ZZrCkb4_1791261141863_45mp6qobqdd296h_f08e8e44-fa4e-44ef-8b09-fe01f19a53f3.jpg?v=1793949744",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5ZZrCkb4_1791261141863_45mp6qobqdd296h_f08e8e44-fa4e-44ef-8b09-fe01f19a53f3.jpg?v=1793949744",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5ZZrCkb4_1791261142586_4wzrpjqkrmaiepd_768a5b65-5994-49fd-a541-1e05128e8146.jpg?v=1793949743",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/JOO9CNtC_KQGGP94V67_2026-09-29_1_eeb09a98-e445-44e5-b5f3-6b374a0f6e1f.jpg?v=1793949743",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5ZZrCkb4_1791261141863_45mp6qobqdd296h.jpg?v=1793078310",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_5ZZrCkb4_1791261142586_4wzrpjqkrmaiepd.jpg?v=1793078310",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/JOO9CNtC_KQGGP94V67_2026-09-29_1.jpg?v=1793078309"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a cute and playful touch to your hairstyle with our Handcrafted Double Pink Puffy Flower Crochet Clip. Featuring two soft, fluffy pink flowers with charming pastel centres, this clip creates a sweet layered floral look while adding a delicate handmade accent to any hairstyle. \u{1FA77}\u{1F338}\u2728Colour: PinkPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:26Z",
    publishedAt: "2026-10-27T05:18:27Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637486655",
    shopifyId: "gid://shopify/Product/8473637486655",
    variantId: "gid://shopify/ProductVariant/44296319565887",
    handle: "accessories-double-puffy-flower-clip-butter-yellow",
    name: "Double Puffy Flower Clip (Butter Yellow)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 450,
    originalPrice: 560,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Gf5d8rYr_1791261147382_w3mqz1mpvoibf7b_2fc69a15-9266-42fc-8b3a-8abf9bdc2134.jpg?v=1793949744",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Gf5d8rYr_1791261147382_w3mqz1mpvoibf7b_2fc69a15-9266-42fc-8b3a-8abf9bdc2134.jpg?v=1793949744",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Gf5d8rYr_1791261147734_1tlugzcl0rq3p90_08a2e2a3-f205-4690-80fe-8ae109ddb805.jpg?v=1793949744",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pMJqlfZz_IIHY8QIQUR_2026-09-29_1_b67e5bd9-e0c0-40ee-8718-380147775442.jpg?v=1793949743",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Gf5d8rYr_1791261147382_w3mqz1mpvoibf7b.jpg?v=1793078309",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_Gf5d8rYr_1791261147734_1tlugzcl0rq3p90.jpg?v=1793078309",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/pMJqlfZz_IIHY8QIQUR_2026-09-29_1.jpg?v=1793078308"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Add a bright and cheerful touch to your hairstyle with our Handcrafted Double Butter Yellow Puffy Flower Crochet Clip. Featuring two soft, fluffy butter yellow flowers with charming pastel centres, this clip creates a sweet layered floral look that instantly elevates any hairstyle. \u{1F33C}\u2728Colour: Butter YellowPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:25Z",
    publishedAt: "2026-10-27T05:18:26Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637453887",
    shopifyId: "gid://shopify/Product/8473637453887",
    variantId: "gid://shopify/ProductVariant/44296319533119",
    handle: "accessories-double-puffy-flower-clip-lavender",
    name: "Double Puffy Flower Clip (Lavender)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_i30mpgUg_1791261127351_gdein6bbk4jjzxk_61780ebf-72b3-4523-9a59-a242f19dd937.jpg?v=1793949745",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_i30mpgUg_1791261127351_gdein6bbk4jjzxk_61780ebf-72b3-4523-9a59-a242f19dd937.jpg?v=1793949745",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/rxCx6XPs_XKYNY9TBT6_2026-09-29_1_a904303b-dbe6-4a68-ac65-24775a52789b.jpg?v=1793949744"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Add a soft and dreamy touch to your hairstyle with our Handcrafted Double Lavender Puffy Flower Crochet Clip. Featuring two fluffy lavender flowers with charming pastel centres, this clip creates a sweet layered floral look while adding a delicate and playful accent to any hairstyle. \u{1F49C}\u{1F338}\u2728Colour: LavenderPerfect for: Everyday hairstyles, casual outings, festive looks, birthdays, gifting, cute surprises & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:25Z",
    publishedAt: "2026-10-27T05:18:25Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637421119",
    shopifyId: "gid://shopify/Product/8473637421119",
    variantId: "gid://shopify/ProductVariant/44296319500351",
    handle: "accessories-daisy-hairclip-purple",
    name: "Daisy Hairclip (Purple)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 499,
    originalPrice: 620,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.45.07PM.png?v=1793967314",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.45.07PM.png?v=1793967314"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Style your hair with a handmade detail using the Daisy Hairclip (Purple). This crochet hair accessory adds colour, texture and a playful artisan touch to everyday looks and special occasions.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:24Z",
    publishedAt: "2026-11-06T07:22:22Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637388351",
    shopifyId: "gid://shopify/Product/8473637388351",
    variantId: "gid://shopify/ProductVariant/44296319467583",
    handle: "accessories-bow-hairclip",
    name: "Bow Hairclip",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 489,
    originalPrice: 610,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qCqCpqXZ_1791261149979_ikg0pazutiuhu27_c21d04e0-0f36-48ba-bc84-14c9a71d279e.jpg?v=1793949747",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qCqCpqXZ_1791261149979_ikg0pazutiuhu27_c21d04e0-0f36-48ba-bc84-14c9a71d279e.jpg?v=1793949747",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qCqCpqXZ_1791261150336_8884msdcyzob4zf_227023dd-ad2c-4f93-bebb-99bdced33a7f.jpg?v=1793949747",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ryE9938N_C7K3H50KX3_2026-09-29_1_2528f79e-b3bc-454f-8541-0ed731ddbde5.jpg?v=1793949747",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qCqCpqXZ_1791261149979_ikg0pazutiuhu27.jpg?v=1793078307",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_qCqCpqXZ_1791261150336_8884msdcyzob4zf.jpg?v=1793078307",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/ryE9938N_C7K3H50KX3_2026-09-29_1.jpg?v=1793078307"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u2022 Material & Construction: Handcrafted From Soft Crochet Yarn, This Bow Hairclip Is Made With Careful Attention To Detail For A Charming, Artisanal Finish.\u2022 Stylish Design: The Classic Bow Silhouette Is Rendered In A Multicolor Palette, Adding A Whimsical And Eye-Catching Accent To Any Hairstyle.\u2022 User Experience: Lightweight And Easy To Wear, This Clip Sits Comfortably In The Hair While Keeping Its Shape Throughout The Day.\u2022 Versatile Occasion: Suited For Everyday Hairstyles, Festive Looks, Casual Outings, Gifting, And Special Occasions.\u2022 Quality Assurance: Each Clip Is Individually Handcrafted By Knotsnco In India, Ensuring Consistent Quality And A Personal, Handmade Touch.\u2022 Variety & Options: Available In A Multicolor Finish, Sold As 1 Piece Per Pack, Making It A Delightful Standalone Gift Or Addition To A Hair Accessory Collection.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:23Z",
    publishedAt: "2026-10-27T05:18:24Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637355583",
    shopifyId: "gid://shopify/Product/8473637355583",
    variantId: "gid://shopify/ProductVariant/44296319434815",
    handle: "accessories-mini-sunflower-clip",
    name: "Mini Sunflower Clip",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/I1WK3Hag_CQ5WVD006B_2026-09-29_1_e3c100a9-15cb-4d14-ae31-b5e6548cc3c6.jpg?v=1793949748",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/I1WK3Hag_CQ5WVD006B_2026-09-29_1_e3c100a9-15cb-4d14-ae31-b5e6548cc3c6.jpg?v=1793949748"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "\u2022 Material & Construction: The Mini Sunflower Clip Is Handcrafted From Soft Crochet Yarn, Shaped Into A Cheerful Sunflower Design That Reflects Careful Artisan Detailing.\u2022 Stylish Design: Its Bright, Multicolor Sunflower Silhouette Brings A Playful And Nature-Inspired Accent To Any Hairstyle Or Hair Accessory Collection.\u2022 User Experience: Lightweight And Easy To Clip In Place, This Accessory Adds An Effortless Handmade Charm To Everyday Hairstyles Without Weighing Hair Down.\u2022 Versatile Occasion: Suited For Everyday Hair Styling, Festive Looks, And Special Occasions, It Transitions Seamlessly From Casual To Celebratory Settings.\u2022 Quality Assurance: Handmade By Knotsnco In India, Each Clip Reflects The Care And Consistency Of Small-Batch Artisan Craftsmanship.\u2022 Ideal For: An Ideal Gifting Choice For Birthdays, Celebrations, And Anyone Who Appreciates Charming, Handcrafted Hair Accessories.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:22Z",
    publishedAt: "2026-10-27T05:18:22Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637322815",
    shopifyId: "gid://shopify/Product/8473637322815",
    variantId: "gid://shopify/ProductVariant/44296319402047",
    handle: "accessories-lotus-gajra",
    name: "Lotus Gajra",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 599,
    originalPrice: 750,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.47.40PM.png?v=1793967466",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.47.40PM.png?v=1793967466"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Style your hair with a handmade detail using the Lotus Gajra. This crochet hair accessory adds colour, texture and a playful artisan touch to everyday looks and special occasions.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:21Z",
    publishedAt: "2026-11-06T07:22:25Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637290047",
    shopifyId: "gid://shopify/Product/8473637290047",
    variantId: "gid://shopify/ProductVariant/44296319369279",
    handle: "accessories-daisy-clip-maroon",
    name: "Daisy Clip (Maroon)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 489,
    originalPrice: 610,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.46.29PM.png?v=1793967396",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.46.29PM.png?v=1793967396"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Style your hair with a handmade detail using the Daisy Clip (Maroon). This crochet hair accessory adds colour, texture and a playful artisan touch to everyday looks and special occasions.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:20Z",
    publishedAt: "2026-11-06T07:22:25Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637257279",
    shopifyId: "gid://shopify/Product/8473637257279",
    variantId: "gid://shopify/ProductVariant/44296319336511",
    handle: "accessories-cherry-blossom-hairclip-pink-4-inch",
    name: "Cherry Blossom Hairclip (Pink 4 inch)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_UHTT3669DS_2026-09-29_1_6fbf59d8-b422-46c9-831f-50b9737956e7.jpg?v=1793949750",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_UHTT3669DS_2026-09-29_1_6fbf59d8-b422-46c9-831f-50b9737956e7.jpg?v=1793949750",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_8LZ4YJUZLG_2026-09-29_2_2474a603-a2a9-4d75-ae0e-974f8c2d4b33.jpg?v=1793949749",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_DBQC5NYXXN_2026-09-29_3_23e894b7-bb94-4a18-8968-0c8678467287.jpg?v=1793949749",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_UHTT3669DS_2026-09-29_1.jpg?v=1793078303",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_8LZ4YJUZLG_2026-09-29_2.jpg?v=1793078303",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yIeeMt1B_DBQC5NYXXN_2026-09-29_3.jpg?v=1793078303"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a delicate floral touch to your everyday look with our Handcrafted Pink Cherry Blossom Crochet Clip. Featuring soft pink crochet petals arranged in a beautiful blossom design, this 4-inch hair clip is lightweight, charming, and perfect for adding a cute handmade accent to any hairstyle. \u{1F497}\u{1F338}\u2728Size: 4 InchesColour: PinkPerfect for: Everyday styling, festive looks, gifting, birthdays, special occasions & cute accessories.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:19Z",
    publishedAt: "2026-10-27T05:18:20Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637224511",
    shopifyId: "gid://shopify/Product/8473637224511",
    variantId: "gid://shopify/ProductVariant/44296319303743",
    handle: "accessories-mogra-gajra",
    name: "Mogra Gajra",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yM9QTosp_59AM62K3UA_2026-09-29_1_8105a89f-17c8-4e29-a47e-8c2493bf0c56.jpg?v=1793949750",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yM9QTosp_59AM62K3UA_2026-09-29_1_8105a89f-17c8-4e29-a47e-8c2493bf0c56.jpg?v=1793949750",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yM9QTosp_E0061BG7OS_2026-09-29_2_cad7971e-323f-4a67-9421-5567da672f90.jpg?v=1793949750",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yM9QTosp_59AM62K3UA_2026-09-29_1.jpg?v=1793078302",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yM9QTosp_E0061BG7OS_2026-09-29_2.jpg?v=1793078302"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u2022 Material & Construction: The Mogra Gajra Is Handcrafted Using Soft Crochet Yarn, Offering A Durable And Lightweight Alternative To Fresh Flower Accessories.\u2022 Stylish Design: Inspired By The Classic Mogra Gajra, This Piece Captures The Timeless Charm Of Traditional Floral Hair Adornments In A Beautifully Crafted Multicolor Form.\u2022 Comfortable Fit: Designed To Sit Comfortably In The Hair, This Gajra Is Lightweight Enough For Extended Wear Throughout Festive Celebrations And Special Occasions.\u2022 Versatile Occasion: Ideal For Hair Styling And Festive Looks, This Gajra Complements Traditional Attire For Weddings, Pujas, Cultural Events, And Everyday Ethnic Wear.\u2022 Quality Craftsmanship: Each Piece Is Carefully Handcrafted By Knotsnco Artisans In India, Ensuring Attention To Detail And A Finish That Lasts Far Longer Than Fresh Flowers.\u2022 Ideal For: Perfectly Suited As A Thoughtful Gift, This Gajra Makes A Charming Addition To Festive Hampers, Return Gifts, And Trousseau Collections.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:18Z",
    publishedAt: "2026-10-27T05:18:19Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637191743",
    shopifyId: "gid://shopify/Product/8473637191743",
    variantId: "gid://shopify/ProductVariant/44296319270975",
    handle: "accessories-cherry-blossom-clip-white-3-inch",
    name: "Cherry Blossom Clip 3 inch",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GLaFXD3i_HKH2QIYAHA_2026-09-29_1.jpg?v=1793949751",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/GLaFXD3i_HKH2QIYAHA_2026-09-29_1.jpg?v=1793949751"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "White",
    description: "Add a delicate floral touch to your everyday look with our Handcrafted White Cherry Blossom Crochet Clip. Featuring soft white crochet petals arranged in a beautiful blossom design, this 3-inch hair clip is lightweight, charming, and perfect for adding a subtle handmade accent to any hairstyle.Its elegant floral design makes it a lovely accessory for both everyday styling and special occasions. \u{1F90D}\u{1F338}\u2728Size: 3 InchesColour: WhitePerfect for: Everyday styling, festive looks, gifting, birthdays, special occasions & cute accessories.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:18Z",
    publishedAt: "2026-11-06T07:22:28Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637158975",
    shopifyId: "gid://shopify/Product/8473637158975",
    variantId: "gid://shopify/ProductVariant/44296319205439",
    handle: "accessories-cherry-blossom-clip-white-4-inch",
    name: "Cherry Blossom Clip (White 4 inch)",
    subtitle: "Handmade Crochet Accessories",
    category: "Accessories",
    rawCategory: "Accessories",
    price: 650,
    originalPrice: 810,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7nSYGYZE_1791261162022_y3cfnr1etz6k2lf_23a3e243-c87e-49ae-b816-6df50e201d97.jpg?v=1793949753",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7nSYGYZE_1791261162022_y3cfnr1etz6k2lf_23a3e243-c87e-49ae-b816-6df50e201d97.jpg?v=1793949753",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7nSYGYZE_1791261162260_sdnbep0ti6xdn2g_db29f4ce-be68-4954-9a5b-33c7284ac927.jpg?v=1793949753",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/FqrpznO_VRXZLV18WE_2026-09-29_1_6a0c1dd4-b414-4165-9234-2598d97eaac4.jpg?v=1793949752",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7nSYGYZE_1791261162022_y3cfnr1etz6k2lf.jpg?v=1793078300",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_7nSYGYZE_1791261162260_sdnbep0ti6xdn2g.jpg?v=1793078300",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/FqrpznO_VRXZLV18WE_2026-09-29_1.jpg?v=1793078300"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "White",
    description: "Add a delicate floral touch to your everyday look with our Handcrafted White Cherry Blossom Crochet Clip. Featuring soft white crochet petals arranged in a beautiful blossom design, this 4-inch hair clip is lightweight, charming, and perfect for adding a subtle handmade accent to any hairstyle.Its elegant floral design makes it a lovely accessory for both everyday styling and special occasions. \u{1F90D}\u{1F338}\u2728Size: 4 InchesColour: WhitePerfect for: Everyday styling, festive looks, gifting, birthdays, special occasions & cute accessories.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-accessories",
      "subtype-hair-accessories"
    ],
    createdAt: "2026-10-27T05:18:17Z",
    publishedAt: "2026-10-27T05:18:17Z",
    collectionHandles: [
      "accessories"
    ]
  },
  {
    id: "gid://shopify/Product/8473637126207",
    shopifyId: "gid://shopify/Product/8473637126207",
    variantId: "gid://shopify/ProductVariant/44296319139903",
    handle: "flowers-character-birthday-hat-bear",
    name: "Birthday Hat Bear",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 380,
    originalPrice: 480,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/oW7pgD9v_7PTC8ICJMV_2026-09-29_1.jpg?v=1793949753",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/oW7pgD9v_7PTC8ICJMV_2026-09-29_1.jpg?v=1793949753",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/oW7pgD9v_IQMZ02PSSU_2026-09-29_2.jpg?v=1793949753"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to your bouquets and gifting arrangements with our Handcrafted Crochet Teddy Bear Character Stick. Featuring a cute brown teddy bear wearing a cheerful blue-and-yellow party hat, this adorable piece brings a fun and festive feel to any gift arrangement.Perfect for adding personality to bouquets, hampers, and special occasion gifts, it\u2019s a charming keepsake that can be enjoyed long after the celebration. \u{1F499}\u{1F49B}\u{1F9F8}\u2728Colour: Brown, Blue & YellowPerfect for: Bouquets, hampers, birthday gifting, kids\u2019 gifts, return gifts & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:16Z",
    publishedAt: "2026-11-06T07:22:30Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473637093439",
    shopifyId: "gid://shopify/Product/8473637093439",
    variantId: "gid://shopify/ProductVariant/44296319107135",
    handle: "flowers-character-graduation",
    name: "Character - Graduation",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.23.11PM.png?v=1796367197",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.23.11PM.png?v=1796367197"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Graduation. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:15Z",
    publishedAt: "2026-11-06T07:22:31Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473637060671",
    shopifyId: "gid://shopify/Product/8473637060671",
    variantId: "gid://shopify/ProductVariant/44296319041599",
    handle: "flowers-character-honey-bee",
    name: "Character - Honey Bee",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.22.46PM.png?v=1796367171",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.22.46PM.png?v=1796367171"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Honey Bee. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:14Z",
    publishedAt: "2026-11-06T07:22:32Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473637027903",
    shopifyId: "gid://shopify/Product/8473637027903",
    variantId: "gid://shopify/ProductVariant/44296319008831",
    handle: "flowers-character-bunny",
    name: "Character - Bunny",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.22.13PM.png?v=1796367139",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.22.13PM.png?v=1796367139"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Bunny. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:13Z",
    publishedAt: "2026-11-06T07:22:33Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636995135",
    shopifyId: "gid://shopify/Product/8473636995135",
    variantId: "gid://shopify/ProductVariant/44296318976063",
    handle: "flowers-character-birthday-cake",
    name: "Character - Birthday Cake",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.21.50PM.png?v=1796367115",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.21.50PM.png?v=1796367115"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Birthday Cake. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:13Z",
    publishedAt: "2026-11-06T07:22:33Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636962367",
    shopifyId: "gid://shopify/Product/8473636962367",
    variantId: "gid://shopify/ProductVariant/44296318910527",
    handle: "flowers-character-pink-penguin",
    name: "Character - Pink Penguin",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.21.26PM.png?v=1796367091",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.21.26PM.png?v=1796367091"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Pink",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Pink Penguin. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:12Z",
    publishedAt: "2026-11-06T07:22:34Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636929599",
    shopifyId: "gid://shopify/Product/8473636929599",
    variantId: "gid://shopify/ProductVariant/44296318877759",
    handle: "flowers-character-blue-penguin",
    name: "Character - Blue Penguin",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.20.54PM.png?v=1796367060",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.20.54PM.png?v=1796367060"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Sky Blue",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Blue Penguin. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:11Z",
    publishedAt: "2026-11-06T07:22:35Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636896831",
    shopifyId: "gid://shopify/Product/8473636896831",
    variantId: "gid://shopify/ProductVariant/44296318844991",
    handle: "flowers-character-hello-kitty",
    name: "Character - Hello Kitty",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.20.27PM.png?v=1796367033",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.20.27PM.png?v=1796367033"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Hello Kitty. This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:10Z",
    publishedAt: "2026-11-06T07:22:35Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636864063",
    shopifyId: "gid://shopify/Product/8473636864063",
    variantId: "gid://shopify/ProductVariant/44296318812223",
    handle: "flowers-character-chick-chenille",
    name: "Character - Chick (Chenille)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.17.26PM.png?v=1796366852",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.17.26PM.png?v=1796366852"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Thank You"
    ],
    color: "Multi",
    description: "Add a playful touch to a bouquet, desk display or gift with the Character - Chick (Chenille). This handmade crochet character design brings a little personality to a thoughtful, handmade gift.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-characters"
    ],
    createdAt: "2026-10-27T05:18:10Z",
    publishedAt: "2026-11-06T07:22:36Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636831295",
    shopifyId: "gid://shopify/Product/8473636831295",
    variantId: "gid://shopify/ProductVariant/44296318779455",
    handle: "flowers-pod",
    name: "Pod",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.16.51PM.png?v=1796366816",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.16.51PM.png?v=1796366816"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Complete a crochet floral arrangement with the Pod. This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:18:09Z",
    publishedAt: "2026-11-06T07:22:37Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636798527",
    shopifyId: "gid://shopify/Product/8473636798527",
    variantId: "gid://shopify/ProductVariant/44296318746687",
    handle: "flowers-mini-daisy",
    name: "Mini Daisy",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 420,
    originalPrice: 530,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/M7HHTDP8_6RQ2MMK0FO_2026-09-29_1_69bf25ee-98e6-4f1e-a1e4-2eccae98f3ca.jpg?v=1793949761",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/M7HHTDP8_6RQ2MMK0FO_2026-09-29_1_69bf25ee-98e6-4f1e-a1e4-2eccae98f3ca.jpg?v=1793949761",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ocn7Itf__1791261168121_zatq139exytyux3.jpg?v=1793078292",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_ocn7Itf__1791261168756_ky8iidjl0m9o7ve.jpg?v=1793078292",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/M7HHTDP8_6RQ2MMK0FO_2026-09-29_1.jpg?v=1793078291"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring a fresh and cheerful touch to your bouquets with our Handcrafted Mini Daisy Crochet. Featuring two delicate white daisy blooms with vibrant yellow centres, soft green leaves, and a beautifully detailed stem, this petite floral piece adds the perfect amount of charm to any arrangement.Its compact design makes it an ideal filler flower, adding volume and texture while blending beautifully with larger crochet blooms. Carefully handmade with love, it\u2019s a timeless floral accent that can be enjoyed for years. \u{1F33C}\u2728Perfect for: Bouquet fillers, custom bouquets, gift hampers, mini arrangements, decor, birthdays, anniversaries & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:18:08Z",
    publishedAt: "2026-10-27T05:18:09Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636765759",
    shopifyId: "gid://shopify/Product/8473636765759",
    variantId: "gid://shopify/ProductVariant/44296318713919",
    handle: "flowers-lavender-heart-stick-red",
    name: "Lavender Heart Stick (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.15.39PM.png?v=1796366746",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.15.39PM.png?v=1796366746"
    ],
    colorSwatches: [
      "#641623",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Complete a crochet floral arrangement with the Lavender Heart Stick (Red). This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:18:07Z",
    publishedAt: "2026-11-06T07:22:38Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636732991",
    shopifyId: "gid://shopify/Product/8473636732991",
    variantId: "gid://shopify/ProductVariant/44296318681151",
    handle: "flowers-lavender-heart-stick-pink",
    name: "Lavender Heart Stick (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.16.18PM.png?v=1796366783",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at12.16.18PM.png?v=1796366783"
    ],
    colorSwatches: [
      "#F472B6",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Complete a crochet floral arrangement with the Lavender Heart Stick (Pink). This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:18:06Z",
    publishedAt: "2026-11-06T07:22:39Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636372543",
    shopifyId: "gid://shopify/Product/8473636372543",
    variantId: "gid://shopify/ProductVariant/44296318320703",
    handle: "flowers-heart-stick-red",
    name: "Heart Stick (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/PtZFaISY_QUE6XOQB10_2026-09-29_1_4d1d3f7d-d0d3-4533-9a8e-f3b7a53828e2.jpg?v=1794494685",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/PtZFaISY_QUE6XOQB10_2026-09-29_1_4d1d3f7d-d0d3-4533-9a8e-f3b7a53828e2.jpg?v=1794494685",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_OKlSGJmD_1791261165112_9m0dp599a5z2f9w.jpg?v=1793078282"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Add a bold touch of love to your bouquets with our Handcrafted Red Crochet Heart Stick. Featuring a beautifully textured heart in vibrant red and a neatly wrapped stem, this charming piece is perfect for creating romantic and eye-catching floral arrangements.A sweet, everlasting alternative to fresh flowers, it makes every bouquet feel extra special. \u2764\uFE0F\u2728Colour: RedPerfect for: Bouquets, hampers, Valentine\u2019s gifting, anniversaries, birthdays & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:59Z",
    publishedAt: "2026-10-27T05:17:59Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636339775",
    shopifyId: "gid://shopify/Product/8473636339775",
    variantId: "gid://shopify/ProductVariant/44296318287935",
    handle: "flowers-baby-breath-pearl-purple",
    name: "Baby Breath Pearl (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190530_be220bd9-4989-4081-a5af-9dbeba74b8c7.png?v=1793973595",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190530_be220bd9-4989-4081-a5af-9dbeba74b8c7.png?v=1793973595"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Little pearls, big charm. This purple baby's breath adds a dreamy detail to custom bouquets and mixed stems.Hand-crocheted by our grandmother artisans in Surat. Pair it with your favourite stems.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:58Z",
    publishedAt: "2026-11-06T07:22:48Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636307007",
    shopifyId: "gid://shopify/Product/8473636307007",
    variantId: "gid://shopify/ProductVariant/44296318255167",
    handle: "flowers-baby-breath-pearl-blue",
    name: "Baby Breath Pearl (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190516.png?v=1793973633",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190516.png?v=1793973633"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Little pearls, big charm. This blue baby's breath adds a dreamy detail to custom bouquets and mixed stems.Hand-crocheted by our grandmother artisans in Surat. Pair it with your favourite stems.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:57Z",
    publishedAt: "2026-11-06T07:22:48Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636274239",
    shopifyId: "gid://shopify/Product/8473636274239",
    variantId: "gid://shopify/ProductVariant/44296318222399",
    handle: "flowers-baby-breath-pink",
    name: "Baby Breath (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190501.png?v=1793973653",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190501.png?v=1793973653"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "The finishing touch every bouquet wants. Pink baby's breath in crochet, perfect for filling out a custom bouquet or adding a blush of softness to mixed stems.Hand-crocheted by our grandmother artisans in Surat. Pair it with your favourite stems.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:57Z",
    publishedAt: "2026-11-06T07:22:49Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636241471",
    shopifyId: "gid://shopify/Product/8473636241471",
    variantId: "gid://shopify/ProductVariant/44296318189631",
    handle: "flowers-baby-breath-off-white",
    name: "Baby Breath (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190445.png?v=1793973685",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06190445.png?v=1793973685"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "White",
    description: "The finishing touch every bouquet wants. Off white baby's breath in crochet, perfect for filling out a custom bouquet or adding softness to mixed stems.Hand-crocheted by our grandmother artisans in Surat. Pair it with your favourite stems.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:56Z",
    publishedAt: "2026-11-06T07:22:50Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636208703",
    shopifyId: "gid://shopify/Product/8473636208703",
    variantId: "gid://shopify/ProductVariant/44296318156863",
    handle: "flowers-monster-leaf",
    name: "Monster Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184140.png?v=1793971528",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184140.png?v=1793971528"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Green",
    description: "Complete a crochet floral arrangement with the Monster Leaf. This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:55Z",
    publishedAt: "2026-11-06T07:22:51Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636175935",
    shopifyId: "gid://shopify/Product/8473636175935",
    variantId: "gid://shopify/ProductVariant/44296318124095",
    handle: "flowers-sage-leaf",
    name: "Sage Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Y7Mqezax_8YR0DIFYJW_2026-09-29_1_0b259da2-f234-4a43-9466-ed8b35e4ad66.jpg?v=1793949774",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Y7Mqezax_8YR0DIFYJW_2026-09-29_1_0b259da2-f234-4a43-9466-ed8b35e4ad66.jpg?v=1793949774",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_8peEgznO_1791261128405_s7yaw5hbkgspx8g.jpg?v=1793078278"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Green",
    description: "Add a soft, natural touch to your floral arrangements with our Handcrafted Sage Leaf Crochet. Featuring a beautifully textured sage-green leaf with detailed crochet work, this delicate piece is perfect for adding greenery, depth, and a balanced finish to your bouquets.Its versatile design pairs beautifully with crochet flowers and fillers, making it an essential element for creating elegant and fuller arrangements. \u{1F33F}\u2728Perfect for: Bouquet fillers, floral arrangements, custom bouquets, gift hampers, decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:54Z",
    publishedAt: "2026-10-27T05:17:55Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636143167",
    shopifyId: "gid://shopify/Product/8473636143167",
    variantId: "gid://shopify/ProductVariant/44296318091327",
    handle: "flowers-round-leaf",
    name: "Round Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 180,
    originalPrice: 230,
    discount: "22% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184109.png?v=1793971570",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184109.png?v=1793971570"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Green",
    description: "Complete a crochet floral arrangement with the Round Leaf. This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:54Z",
    publishedAt: "2026-11-06T07:22:52Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636110399",
    shopifyId: "gid://shopify/Product/8473636110399",
    variantId: "gid://shopify/ProductVariant/44296318058559",
    handle: "flowers-regular-leaf",
    name: "Regular Leaf",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 180,
    originalPrice: 230,
    discount: "22% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184054.png?v=1793972026",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06184054.png?v=1793972026"
    ],
    colorSwatches: [
      "#86EFAC",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Green",
    description: "Complete a crochet floral arrangement with the Regular Leaf. This handmade foliage or filler piece adds a finishing detail to bouquets, mixed stems and personalized floral gifts.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers",
      "subtype-fillers"
    ],
    createdAt: "2026-10-27T05:17:53Z",
    publishedAt: "2026-11-06T07:22:53Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636077631",
    shopifyId: "gid://shopify/Product/8473636077631",
    variantId: "gid://shopify/ProductVariant/44296318025791",
    handle: "flowers-fairy-lotus-purple",
    name: "Fairy Lotus (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182706.png?v=1793969854",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182706.png?v=1793969854"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Fairy Lotus (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:52Z",
    publishedAt: "2026-11-06T07:22:54Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636044863",
    shopifyId: "gid://shopify/Product/8473636044863",
    variantId: "gid://shopify/ProductVariant/44296317993023",
    handle: "flowers-fairy-lotus-pink",
    name: "Fairy Lotus (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182650.png?v=1793970063",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182650.png?v=1793970063"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Fairy Lotus (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:52Z",
    publishedAt: "2026-11-06T07:22:55Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473636012095",
    shopifyId: "gid://shopify/Product/8473636012095",
    variantId: "gid://shopify/ProductVariant/44296317960255",
    handle: "flowers-fairy-lotus-blue",
    name: "Fairy Lotus (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182631.png?v=1793970098",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06182631.png?v=1793970098"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Enjoy the charm of flowers that never wilt with the Fairy Lotus (Blue). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:51Z",
    publishedAt: "2026-11-06T07:22:55Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635979327",
    shopifyId: "gid://shopify/Product/8473635979327",
    variantId: "gid://shopify/ProductVariant/44296317927487",
    handle: "flowers-cherry-blossom",
    name: "Cherry Blossom",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194217.png?v=1793974524",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194217.png?v=1793974524"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Soft cherry blossoms that stay in bloom all year. Mix into a custom bouquet or gift one stem on its own.Hand-crocheted by our grandmother artisans in Surat.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:50Z",
    publishedAt: "2026-11-06T07:22:56Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635946559",
    shopifyId: "gid://shopify/Product/8473635946559",
    variantId: "gid://shopify/ProductVariant/44296317894719",
    handle: "flowers-jasmine",
    name: "Jasmine",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194209_3f031f30-cd0f-49b8-8596-62e62e04c220.png?v=1793975862",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194209_3f031f30-cd0f-49b8-8596-62e62e04c220.png?v=1793975862"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Enjoy the charm of flowers that never wilt with the Jasmine. This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:49Z",
    publishedAt: "2026-11-06T07:22:57Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635913791",
    shopifyId: "gid://shopify/Product/8473635913791",
    variantId: "gid://shopify/ProductVariant/44296317861951",
    handle: "flowers-lavender-pink",
    name: "Lavender (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193252.png?v=1793973799",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193252.png?v=1793973799"
    ],
    colorSwatches: [
      "#F472B6",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Lavender (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:48Z",
    publishedAt: "2026-11-06T07:22:58Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635881023",
    shopifyId: "gid://shopify/Product/8473635881023",
    variantId: "gid://shopify/ProductVariant/44296317829183",
    handle: "flowers-lavender-lilac",
    name: "Lavender (Lilac)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193243.png?v=1793973873",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193243.png?v=1793973873"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Lavender (Lilac). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:48Z",
    publishedAt: "2026-11-06T07:22:58Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635848255",
    shopifyId: "gid://shopify/Product/8473635848255",
    variantId: "gid://shopify/ProductVariant/44296317796415",
    handle: "flowers-lavender-butter-yellow",
    name: "Lavender (Butter Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193231.png?v=1793973894",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193231.png?v=1793973894"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Lavender (Butter Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:47Z",
    publishedAt: "2026-11-06T07:22:59Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635815487",
    shopifyId: "gid://shopify/Product/8473635815487",
    variantId: "gid://shopify/ProductVariant/44296317763647",
    handle: "flowers-lavender-off-white",
    name: "Lavender (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193219.png?v=1793973828",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06193219.png?v=1793973828"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Lavender (Off White). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:46Z",
    publishedAt: "2026-11-06T07:23:00Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635782719",
    shopifyId: "gid://shopify/Product/8473635782719",
    variantId: "gid://shopify/ProductVariant/44296317730879",
    handle: "flowers-dahlia-pink",
    name: "Dahlia (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 800,
    originalPrice: 1e3,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194407.png?v=1793975911",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194407.png?v=1793975911"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Dahlia (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:46Z",
    publishedAt: "2026-11-06T07:23:00Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635749951",
    shopifyId: "gid://shopify/Product/8473635749951",
    variantId: "gid://shopify/ProductVariant/44296317698111",
    handle: "flowers-dahlia-purple",
    name: "Dahlia (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 800,
    originalPrice: 1e3,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194412.png?v=1793975931",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194412.png?v=1793975931"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Dahlia (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:45Z",
    publishedAt: "2026-11-06T07:23:01Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635717183",
    shopifyId: "gid://shopify/Product/8473635717183",
    variantId: "gid://shopify/ProductVariant/44296317665343",
    handle: "flowers-heart-tulip-red",
    name: "Heart Tulip (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194419.png?v=1793975959",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194419.png?v=1793975959"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Enjoy the charm of flowers that never wilt with the Heart Tulip (Red). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:44Z",
    publishedAt: "2026-11-06T07:23:02Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635684415",
    shopifyId: "gid://shopify/Product/8473635684415",
    variantId: "gid://shopify/ProductVariant/44296317632575",
    handle: "flowers-heart-tulip-pink",
    name: "Heart Tulip (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194427_47f45616-783d-4f6f-bf55-a887b8ea53dc.png?v=1793976009",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06194427_47f45616-783d-4f6f-bf55-a887b8ea53dc.png?v=1793976009"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Heart Tulip (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:43Z",
    publishedAt: "2026-11-06T07:23:03Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635651647",
    shopifyId: "gid://shopify/Product/8473635651647",
    variantId: "gid://shopify/ProductVariant/44296317599807",
    handle: "flowers-daisy-blue",
    name: "Daisy (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201052.png?v=1793976173",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201052.png?v=1793976173"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Enjoy the charm of flowers that never wilt with the Daisy (Blue). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:43Z",
    publishedAt: "2026-11-06T07:23:04Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635618879",
    shopifyId: "gid://shopify/Product/8473635618879",
    variantId: "gid://shopify/ProductVariant/44296317567039",
    handle: "flowers-daisy-pink",
    name: "Daisy (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201042.png?v=1793976202",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201042.png?v=1793976202"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Daisy (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:42Z",
    publishedAt: "2026-11-06T07:23:04Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635586111",
    shopifyId: "gid://shopify/Product/8473635586111",
    variantId: "gid://shopify/ProductVariant/44296317534271",
    handle: "flowers-daisy-white",
    name: "White Daisy",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/HF5sm1hI_P9KTJJADXB_2026-09-29_1.jpg?v=1795589334",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/HF5sm1hI_P9KTJJADXB_2026-09-29_1.jpg?v=1795589334"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "Bright, cheerful, and timeless, our Handcrafted White Daisy Crochet Flower adds a touch of happiness to any gift or bouquet. Featuring soft white crocheted petals, a vibrant yellow centre, and a detailed green stem with a leaf, every piece is carefully handmade with love.Unlike fresh flowers, this beautiful daisy stays in bloom forever, making it a meaningful keepsake for your loved ones. Perfect for creating customised bouquets, adding to gift hampers, or gifting as a sweet everlasting flower. \u{1F33C}\u2728Perfect for: Bouquets, birthdays, anniversaries, gift hampers, return gifts, home decor & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:41Z",
    publishedAt: "2026-11-06T07:23:05Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635553343",
    shopifyId: "gid://shopify/Product/8473635553343",
    variantId: "gid://shopify/ProductVariant/44296317501503",
    handle: "flowers-cynthia-yellow",
    name: "Cynthia (Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201123.png?v=1793976293",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201123.png?v=1793976293"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Cynthia (Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:40Z",
    publishedAt: "2026-11-06T07:23:06Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635520575",
    shopifyId: "gid://shopify/Product/8473635520575",
    variantId: "gid://shopify/ProductVariant/44296317468735",
    handle: "flowers-cynthia-purple",
    name: "Cynthia (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201157.png?v=1793978322",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201157.png?v=1793978322"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Cynthia (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:40Z",
    publishedAt: "2026-11-06T07:23:07Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635487807",
    shopifyId: "gid://shopify/Product/8473635487807",
    variantId: "gid://shopify/ProductVariant/44296317435967",
    handle: "flowers-cynthia-blue",
    name: "Cynthia (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201148_014fd092-8f8f-4973-b510-e6b091b3873b.png?v=1794043324",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201148_014fd092-8f8f-4973-b510-e6b091b3873b.png?v=1794043324"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Enjoy the charm of flowers that never wilt with the Cynthia (Blue). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:39Z",
    publishedAt: "2026-11-06T07:23:08Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635455039",
    shopifyId: "gid://shopify/Product/8473635455039",
    variantId: "gid://shopify/ProductVariant/44296317403199",
    handle: "flowers-cynthia-pink",
    name: "Cynthia (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201205.png?v=1794043351",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06201205.png?v=1794043351"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Cynthia (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:38Z",
    publishedAt: "2026-11-06T07:23:08Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635422271",
    shopifyId: "gid://shopify/Product/8473635422271",
    variantId: "gid://shopify/ProductVariant/44296317370431",
    handle: "flowers-marigold-butter-yellow",
    name: "Marigold (Butter Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145331.png?v=1794043530",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145331.png?v=1794043530"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Marigold (Butter Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:37Z",
    publishedAt: "2026-11-06T07:23:09Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635389503",
    shopifyId: "gid://shopify/Product/8473635389503",
    variantId: "gid://shopify/ProductVariant/44296317337663",
    handle: "flowers-carnation-purple-shaded",
    name: "Carnation (Purple - Shaded)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145440.png?v=1794043857",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145440.png?v=1794043857"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "A shaded purple carnation that never wilts. Display one on its own or pair a few into a bouquet you design yourself.Hand-crocheted by our grandmother artisans in Surat.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:37Z",
    publishedAt: "2026-11-06T07:23:10Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635356735",
    shopifyId: "gid://shopify/Product/8473635356735",
    variantId: "gid://shopify/ProductVariant/44296317304895",
    handle: "flowers-carnation-off-white",
    name: "Carnation (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145454.png?v=1794043903",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145454.png?v=1794043903"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "A classic carnation that never wilts. Display one on its own or pair a few into a bouquet you design yourself.Hand-crocheted by our grandmother artisans in Surat.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:36Z",
    publishedAt: "2026-11-06T07:23:11Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635323967",
    shopifyId: "gid://shopify/Product/8473635323967",
    variantId: "gid://shopify/ProductVariant/44296317272127",
    handle: "flowers-lotus-shaded-pink",
    name: "Lotus (Shaded Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 750,
    originalPrice: 940,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145513.png?v=1794044145",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07145513.png?v=1794044145"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Lotus (Shaded Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:35Z",
    publishedAt: "2026-11-06T07:23:11Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635291199",
    shopifyId: "gid://shopify/Product/8473635291199",
    variantId: "gid://shopify/ProductVariant/44296317239359",
    handle: "flowers-lotus-pink",
    name: "Pink Lotus",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 900,
    originalPrice: 1150,
    discount: "22% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/k940KGAH_2OT96H05C8_2026-09-29_1.jpg?v=1793949796",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/k940KGAH_2OT96H05C8_2026-09-29_1.jpg?v=1793949796",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/k940KGAH_QN8I4BTIYD_2026-09-29_2.jpg?v=1793949795",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/k940KGAH_Y3KQDW1R9O_2026-09-29_3.jpg?v=1793949795"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a graceful and elegant touch to your collection with our Handcrafted Pink Lotus Crochet. Featuring beautifully layered pink petals and a detailed crochet finish, this 15-inch lotus makes a stunning statement while bringing a soft, floral charm to any space. \u{1F337}\u2728Made with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh flowers.Size: 15 InchesColour: PinkPerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:34Z",
    publishedAt: "2026-11-06T07:23:12Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635258431",
    shopifyId: "gid://shopify/Product/8473635258431",
    variantId: "gid://shopify/ProductVariant/44296317206591",
    handle: "flowers-van-gogh",
    name: "Van Gogh",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150625.png?v=1794044239",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150625.png?v=1794044239"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Enjoy the charm of flowers that never wilt with the Van Gogh. This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:34Z",
    publishedAt: "2026-11-06T07:23:13Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635225663",
    shopifyId: "gid://shopify/Product/8473635225663",
    variantId: "gid://shopify/ProductVariant/44296317173823",
    handle: "flowers-tiger-lily-makeup-blue",
    name: "Tiger Lily Blue",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EfoClDCo_AOOFXDMME0_2026-09-29_2.jpg?v=1793949798",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EfoClDCo_AOOFXDMME0_2026-09-29_2.jpg?v=1793949798",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EfoClDCo_F87KIIUERV_2026-09-29_1.jpg?v=1793949798"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Add a bold and elegant floral touch to your collection with our Tiger Lily Crochet. Featuring beautifully layered petals in a rich blue shade, this 12-inch flower is carefully handcrafted to capture the graceful look of a blooming lily.Its statement size makes it perfect for creating eye-catching bouquets or displaying it on its own as a beautiful everlasting flower. \u{1F499}\u{1F338}\u2728Size: 12 InchesColour: BluePerfect for: Statement bouquets, gifting, room decor, birthdays, anniversaries & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:33Z",
    publishedAt: "2026-11-06T07:23:14Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635192895",
    shopifyId: "gid://shopify/Product/8473635192895",
    variantId: "gid://shopify/ProductVariant/44296317141055",
    handle: "flowers-tiger-lily-makeup-pink",
    name: "Tiger Lily (Makeup - Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150645.png?v=1794044268",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150645.png?v=1794044268"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Tiger Lily (Makeup - Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:32Z",
    publishedAt: "2026-11-06T07:23:15Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635160127",
    shopifyId: "gid://shopify/Product/8473635160127",
    variantId: "gid://shopify/ProductVariant/44296317108287",
    handle: "flowers-tiger-lily-maroon",
    name: "Tiger Lily (Maroon)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150653.png?v=1794044293",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07150653.png?v=1794044293"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Enjoy the charm of flowers that never wilt with the Tiger Lily (Maroon). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:32Z",
    publishedAt: "2026-11-06T07:23:16Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635127359",
    shopifyId: "gid://shopify/Product/8473635127359",
    variantId: "gid://shopify/ProductVariant/44296317042751",
    handle: "flowers-tiger-lily-pink",
    name: "Tiger Lily (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/MpOpmvn8_XGXV1GYLDL_2026-09-29_2_a6ae283a-88f0-4d20-ac43-b7f760f7434f.jpg?v=1793949799",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/MpOpmvn8_XGXV1GYLDL_2026-09-29_2_a6ae283a-88f0-4d20-ac43-b7f760f7434f.jpg?v=1793949799",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/MpOpmvn8_MN2ZUANBK7_2026-09-29_1_bee227c9-68ae-4405-8368-8422156d53a8.jpg?v=1793949800"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a soft and elegant touch to your floral collection with our Handcrafted Pink Lily Crochet. Featuring beautifully layered pink petals, delicate floral detailing, a graceful green stem, and crochet leaves, this 12-inch lily makes a charming statement. \u{1F33F}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh flowers.Size: 12 InchesColour: PinkPerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:30Z",
    publishedAt: "2026-10-27T05:17:31Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473635029055",
    shopifyId: "gid://shopify/Product/8473635029055",
    variantId: "gid://shopify/ProductVariant/44296316944447",
    handle: "flowers-tiger-lily-yellow",
    name: "Tiger Lily Butter Yellow",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/8yDf4FsV_6J026WWPFK_2026-09-29_2.jpg?v=1793949800",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/8yDf4FsV_6J026WWPFK_2026-09-29_2.jpg?v=1793949800",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/8yDf4FsV_WGRZRZ218T_2026-09-29_1.jpg?v=1793949800",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/8yDf4FsV_P2WEGAHRSS_2026-09-29_3.jpg?v=1793949800"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Add a soft and cheerful touch to your floral collection with our Handcrafted Butter Yellow Lily Crochet. Featuring beautifully layered petals in a delicate butter yellow shade, along with a graceful green stem and crochet leaf, this 12-inch lily brings warmth and elegance to any bouquet or space. \u{1F33C}\u{1F33F}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it\u2019s a lovely everlasting alternative to fresh flowers.Size: 12 InchesColour: Butter YellowPerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:30Z",
    publishedAt: "2026-11-06T07:23:17Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634996287",
    shopifyId: "gid://shopify/Product/8473634996287",
    variantId: "gid://shopify/ProductVariant/44296316911679",
    handle: "flowers-cosmos-yellow",
    name: "Cosmos (Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151056.png?v=1794044769",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151056.png?v=1794044769"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Cosmos (Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:29Z",
    publishedAt: "2026-11-06T07:23:18Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634963519",
    shopifyId: "gid://shopify/Product/8473634963519",
    variantId: "gid://shopify/ProductVariant/44296316878911",
    handle: "flowers-cosmos-pink",
    name: "Cosmos (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151103.png?v=1794044791",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151103.png?v=1794044791"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Cosmos (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:28Z",
    publishedAt: "2026-11-06T07:23:18Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634930751",
    shopifyId: "gid://shopify/Product/8473634930751",
    variantId: "gid://shopify/ProductVariant/44296316846143",
    handle: "flowers-cosmos-blue",
    name: "Cosmos (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151119.png?v=1794044815",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151119.png?v=1794044815"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Enjoy the charm of flowers that never wilt with the Cosmos (Blue). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:27Z",
    publishedAt: "2026-11-06T07:23:19Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634897983",
    shopifyId: "gid://shopify/Product/8473634897983",
    variantId: "gid://shopify/ProductVariant/44296316813375",
    handle: "flowers-rapunzel-lily",
    name: "Rapunzel Lily",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151132.png?v=1794044855",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151132.png?v=1794044855"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Multi",
    description: "Enjoy the charm of flowers that never wilt with the Rapunzel Lily. This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:27Z",
    publishedAt: "2026-11-06T07:23:19Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634865215",
    shopifyId: "gid://shopify/Product/8473634865215",
    variantId: "gid://shopify/ProductVariant/44296316780607",
    handle: "flowers-open-tulip-red",
    name: "Open Tulip (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151149.png?v=1794044878",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-07151149.png?v=1794044878"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Enjoy the charm of flowers that never wilt with the Open Tulip (Red). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:26Z",
    publishedAt: "2026-11-06T07:23:20Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634832447",
    shopifyId: "gid://shopify/Product/8473634832447",
    variantId: "gid://shopify/ProductVariant/44296316747839",
    handle: "flowers-open-tulip-off-white",
    name: "Open Tulip (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.15.22PM.png?v=1796370329",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.15.22PM.png?v=1796370329"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "Enjoy the charm of flowers that never wilt with the Open Tulip (Off White). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:25Z",
    publishedAt: "2026-11-06T07:23:20Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634799679",
    shopifyId: "gid://shopify/Product/8473634799679",
    variantId: "gid://shopify/ProductVariant/44296316715071",
    handle: "flowers-open-tulip-purple",
    name: "Open Tulip (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.14.50PM.png?v=1796370297",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.14.50PM.png?v=1796370297"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Open Tulip (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:24Z",
    publishedAt: "2026-11-06T07:23:21Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634766911",
    shopifyId: "gid://shopify/Product/8473634766911",
    variantId: "gid://shopify/ProductVariant/44296316682303",
    handle: "flowers-open-tulip-pink",
    name: "Open Tulip (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.14.23PM.png?v=1796370270",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.14.23PM.png?v=1796370270"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Open Tulip (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:24Z",
    publishedAt: "2026-11-06T07:23:21Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634734143",
    shopifyId: "gid://shopify/Product/8473634734143",
    variantId: "gid://shopify/ProductVariant/44296316649535",
    handle: "flowers-open-tulip-butter-yellow",
    name: "Open Tulip (Butter Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 280,
    originalPrice: 350,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.54PM.png?v=1796370241",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.54PM.png?v=1796370241"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Open Tulip (Butter Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:23Z",
    publishedAt: "2026-11-06T07:23:22Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634701375",
    shopifyId: "gid://shopify/Product/8473634701375",
    variantId: "gid://shopify/ProductVariant/44296316616767",
    handle: "flowers-regular-tulip-sky-blue",
    name: "Regular Tulip (Sky Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.30PM.png?v=1796370220",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.30PM.png?v=1796370220"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Sky Blue",
    description: "Enjoy the charm of flowers that never wilt with the Regular Tulip (Sky Blue). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:22Z",
    publishedAt: "2026-11-06T07:23:22Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634668607",
    shopifyId: "gid://shopify/Product/8473634668607",
    variantId: "gid://shopify/ProductVariant/44296316583999",
    handle: "flowers-regular-tulip-off-white",
    name: "Regular Tulip (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.07PM.png?v=1796370193",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.13.07PM.png?v=1796370193"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "White",
    description: "Enjoy the charm of flowers that never wilt with the Regular Tulip (Off White). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:21Z",
    publishedAt: "2026-11-06T07:23:23Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634635839",
    shopifyId: "gid://shopify/Product/8473634635839",
    variantId: "gid://shopify/ProductVariant/44296316551231",
    handle: "flowers-regular-tulip-purple",
    name: "Regular Tulip (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.12.37PM.png?v=1796370162",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.12.37PM.png?v=1796370162"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pastel Lilac",
    description: "Enjoy the charm of flowers that never wilt with the Regular Tulip (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:21Z",
    publishedAt: "2026-11-06T07:23:23Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634603071",
    shopifyId: "gid://shopify/Product/8473634603071",
    variantId: "gid://shopify/ProductVariant/44296316518463",
    handle: "flowers-regular-tulip-pink",
    name: "Regular Tulip (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.11.39PM.png?v=1796370105",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.11.39PM.png?v=1796370105"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Regular Tulip (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:20Z",
    publishedAt: "2026-11-06T07:23:24Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634570303",
    shopifyId: "gid://shopify/Product/8473634570303",
    variantId: "gid://shopify/ProductVariant/44296316485695",
    handle: "flowers-regular-tulip-butter-yellow",
    name: "Regular Tulip (Butter Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.11.00PM.png?v=1796370067",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.11.00PM.png?v=1796370067"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Regular Tulip (Butter Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:19Z",
    publishedAt: "2026-11-06T07:23:24Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634537535",
    shopifyId: "gid://shopify/Product/8473634537535",
    variantId: "gid://shopify/ProductVariant/44296316452927",
    handle: "flowers-xl-sunflower-double-layered-maroon",
    name: "XL Sunflower - Double Layered (Maroon)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174451_d8228175-78df-4cbb-a028-21cd6e3d4d49.png?v=1793967562",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174451_d8228175-78df-4cbb-a028-21cd6e3d4d49.png?v=1793967562"
    ],
    colorSwatches: [
      "#641623",
      "#F7BE44"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Enjoy the charm of flowers that never wilt with the XL Sunflower - Double Layered (Maroon). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:19Z",
    publishedAt: "2026-11-06T07:23:25Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634504767",
    shopifyId: "gid://shopify/Product/8473634504767",
    variantId: "gid://shopify/ProductVariant/44296316420159",
    handle: "flowers-xl-sunflower-double-layered-pink",
    name: "XL Sunflower - Double Layered (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174437.png?v=1793967384",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174437.png?v=1793967384"
    ],
    colorSwatches: [
      "#F7BE44",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the XL Sunflower - Double Layered (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:18Z",
    publishedAt: "2026-11-06T07:23:25Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634471999",
    shopifyId: "gid://shopify/Product/8473634471999",
    variantId: "gid://shopify/ProductVariant/44296316387391",
    handle: "flowers-xl-sunflower-double-layered-regular",
    name: "XL Sunflower - Double Layered (Regular)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 550,
    originalPrice: 690,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174355.png?v=1793967311",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06174355.png?v=1793967311"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the XL Sunflower - Double Layered (Regular). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:17Z",
    publishedAt: "2026-11-06T07:23:25Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634439231",
    shopifyId: "gid://shopify/Product/8473634439231",
    variantId: "gid://shopify/ProductVariant/44296316354623",
    handle: "flowers-regular-sunflower",
    name: "Regular Sunflower",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06172451.png?v=1793966122",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06172451.png?v=1793966122"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Regular Sunflower. This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:16Z",
    publishedAt: "2026-11-06T07:23:26Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634406463",
    shopifyId: "gid://shopify/Product/8473634406463",
    variantId: "gid://shopify/ProductVariant/44296316321855",
    handle: "flowers-shaded-rose-peach",
    name: "Shaded Rose (Peach)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175129.png?v=1793967766",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175129.png?v=1793967766"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Shaded Rose (Peach). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:15Z",
    publishedAt: "2026-11-06T07:23:26Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634373695",
    shopifyId: "gid://shopify/Product/8473634373695",
    variantId: "gid://shopify/ProductVariant/44296316289087",
    handle: "flowers-shaded-rose-purple",
    name: "Shaded Rose (Purple)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175114.png?v=1793967788",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175114.png?v=1793967788"
    ],
    colorSwatches: [
      "#F472B6",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Shaded Rose (Purple). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:15Z",
    publishedAt: "2026-11-06T07:23:27Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634340927",
    shopifyId: "gid://shopify/Product/8473634340927",
    variantId: "gid://shopify/ProductVariant/44296316223551",
    handle: "flowers-shaded-rose-blue",
    name: "Shaded Rose (Blue)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 300,
    discount: "17% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/VN4xCNqW_HXE9V8BGM9_2026-09-29_2_2457b4b0-577a-4de0-966c-c3d427d30ec5.jpg?v=1793949810",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/VN4xCNqW_HXE9V8BGM9_2026-09-29_2_2457b4b0-577a-4de0-966c-c3d427d30ec5.jpg?v=1793949810",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/VN4xCNqW_UVHVOGC7JE_2026-09-29_1_dc348d0c-59a8-41c5-aa6a-f01e5e1172e5.jpg?v=1793949811"
    ],
    colorSwatches: [
      "#F472B6",
      "#BAE6FD"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Add a soft and dreamy touch to your floral collection with our Handcrafted Shaded Blue & White Rose Crochet. Featuring beautifully layered petals with an elegant blue-to-white shaded effect, this 10-inch rose creates a unique and eye-catching look. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a charming everlasting alternative to fresh flowers.Size: 10 InchesColour: Blue & WhitePerfect for: Bouquets, gifting, hampers, room decor, birthdays, anniversaries, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:14Z",
    publishedAt: "2026-10-27T05:17:15Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634275391",
    shopifyId: "gid://shopify/Product/8473634275391",
    variantId: "gid://shopify/ProductVariant/44296316125247",
    handle: "flowers-shaded-rose-pink",
    name: "Shaded Rose (Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175039.png?v=1793967842",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175039.png?v=1793967842"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Shaded Rose (Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:13Z",
    publishedAt: "2026-11-06T07:23:28Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634209855",
    shopifyId: "gid://shopify/Product/8473634209855",
    variantId: "gid://shopify/ProductVariant/44296316026943",
    handle: "flowers-thai-rose",
    name: "Thai Rose",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175021.png?v=1793967735",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175021.png?v=1793967735"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Thai Rose. This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:13Z",
    publishedAt: "2026-11-06T07:23:28Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634078783",
    shopifyId: "gid://shopify/Product/8473634078783",
    variantId: "gid://shopify/ProductVariant/44296315830335",
    handle: "flowers-xl-rose-red",
    name: "XL Rose (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 650,
    originalPrice: 810,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_QF3WPDN9U5_2026-09-29_1_0fc72431-636f-4824-bf6f-61f7d8054fd1.jpg?v=1793949812",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_QF3WPDN9U5_2026-09-29_1_0fc72431-636f-4824-bf6f-61f7d8054fd1.jpg?v=1793949812",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_T40Q1WBCHV_2026-09-29_2_99db06c7-ad5e-48c2-90f6-3003bc3725f2.jpg?v=1793949812",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_QF3WPDN9U5_2026-09-29_1.jpg?v=1793078234",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/LblZM5aH_T40Q1WBCHV_2026-09-29_2.jpg?v=1793078234"
    ],
    colorSwatches: [
      "#641623",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Add a bold and romantic touch to your floral collection with our Handcrafted XL Red Rose Crochet. Featuring beautifully layered petals in a rich red shade, this 13-inch statement rose brings timeless elegance and charm to any bouquet or space. \u{1F339}\u2728Crafted with soft yarn and designed to stay beautiful for a long time, it makes a lovely everlasting alternative to fresh roses.Size: 13 InchesColour: RedPerfect for: Statement bouquets, gifting, hampers, room decor, birthdays, anniversaries, Valentine\u2019s Day, special occasions & floral arrangements.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:11Z",
    publishedAt: "2026-10-27T05:17:11Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473634013247",
    shopifyId: "gid://shopify/Product/8473634013247",
    variantId: "gid://shopify/ProductVariant/44296315732031",
    handle: "flowers-regular-rose-lilac",
    name: "Regular Rose (Lilac)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175631.png?v=1793968007",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175631.png?v=1793968007"
    ],
    colorSwatches: [
      "#F472B6",
      "#E0BBE4"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Regular Rose (Lilac). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:10Z",
    publishedAt: "2026-11-06T07:23:30Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473633947711",
    shopifyId: "gid://shopify/Product/8473633947711",
    variantId: "gid://shopify/ProductVariant/44296315633727",
    handle: "flowers-regular-rose-butter-yellow",
    name: "Regular Rose (Butter Yellow)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175558.png?v=1793968352",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175558.png?v=1793968352"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFF2A3",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Yellow",
    description: "Enjoy the charm of flowers that never wilt with the Regular Rose (Butter Yellow). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:09Z",
    publishedAt: "2026-11-06T07:23:30Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473633882175",
    shopifyId: "gid://shopify/Product/8473633882175",
    variantId: "gid://shopify/ProductVariant/44296315535423",
    handle: "flowers-regular-rose-off-white",
    name: "Regular Rose (Off White)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175531.png?v=1793969308",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175531.png?v=1793969308"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Regular Rose (Off White). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:08Z",
    publishedAt: "2026-10-27T05:17:09Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473633816639",
    shopifyId: "gid://shopify/Product/8473633816639",
    variantId: "gid://shopify/ProductVariant/44296315437119",
    handle: "flowers-regular-rose-red",
    name: "Regular Rose (Red)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175510.png?v=1793969360",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175510.png?v=1793969360"
    ],
    colorSwatches: [
      "#641623",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Maroon",
    description: "Enjoy the charm of flowers that never wilt with the Regular Rose (Red). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:08Z",
    publishedAt: "2026-10-27T05:17:08Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473633751103",
    shopifyId: "gid://shopify/Product/8473633751103",
    variantId: "gid://shopify/ProductVariant/44296315338815",
    handle: "flowers-regular-rose-baby-pink",
    name: "Regular Rose (Baby Pink)",
    subtitle: "Handmade Crochet Flowers",
    category: "Flowers",
    rawCategory: "Flowers",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175458_a8a4d922-17f1-42d5-a5d8-a06403753cc8.png?v=1793969486",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06175458_a8a4d922-17f1-42d5-a5d8-a06403753cc8.png?v=1793969486"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Birthdays",
      "Anniversaries"
    ],
    color: "Pink",
    description: "Enjoy the charm of flowers that never wilt with the Regular Rose (Baby Pink). This handmade crochet flower stem can be displayed on its own or paired with other stems to create a lasting, personalized bouquet.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flowers"
    ],
    createdAt: "2026-10-27T05:17:07Z",
    publishedAt: "2026-10-27T05:17:07Z",
    collectionHandles: [
      "flowers"
    ]
  },
  {
    id: "gid://shopify/Product/8473633685567",
    shopifyId: "gid://shopify/Product/8473633685567",
    variantId: "gid://shopify/ProductVariant/44296315207743",
    handle: "home-decor-the-lavender-fields-vase",
    name: "The Lavender Fields Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1900,
    originalPrice: 2400,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.42.34PM.png?v=1793967161",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.42.34PM.png?v=1793967161"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Bring handmade floral character to your space with the The Lavender Fields Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:06Z",
    publishedAt: "2026-11-06T07:23:31Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633620031",
    shopifyId: "gid://shopify/Product/8473633620031",
    variantId: "gid://shopify/ProductVariant/44296315109439",
    handle: "home-decor-autumn-gold-vase",
    name: "Autumn Gold Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1900,
    originalPrice: 2400,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.42.11PM.png?v=1793967139",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.42.11PM.png?v=1793967139"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Warm golden tones, zero fuss. This crochet vase brings a cosy autumn feel to your shelf all year round, and it never needs water.Hand-crocheted by our artisans in Surat, so no two are exactly alike. A lovely housewarming or just-because gift.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:05Z",
    publishedAt: "2026-11-06T07:23:32Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633554495",
    shopifyId: "gid://shopify/Product/8473633554495",
    variantId: "gid://shopify/ProductVariant/44296315011135",
    handle: "home-decor-heavenly-harmony-vase",
    name: "Heavenly Harmony Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1600,
    originalPrice: 2e3,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.50PM.png?v=1793967117",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.50PM.png?v=1793967117"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Heavenly Harmony Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:04Z",
    publishedAt: "2026-11-06T07:23:32Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633488959",
    shopifyId: "gid://shopify/Product/8473633488959",
    variantId: "gid://shopify/ProductVariant/44296314912831",
    handle: "home-decor-ocean-breeze-vase",
    name: "Ocean Breeze Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.24PM.png?v=1793967090",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.24PM.png?v=1793967090"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Bring handmade floral character to your space with the Ocean Breeze Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:03Z",
    publishedAt: "2026-11-06T07:23:33Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633423423",
    shopifyId: "gid://shopify/Product/8473633423423",
    variantId: "gid://shopify/ProductVariant/44296314814527",
    handle: "home-decor-blushing-beauty-vase",
    name: "Blushing Beauty Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.03PM.png?v=1793967070",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.41.03PM.png?v=1793967070"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Soft, blushy and impossible to ignore. This crochet vase is a sweet little centrepiece for your desk, shelf or side table, and it stays pretty forever.Handmade by our grandmother artisans in Surat, with small variations that make each piece one of a kind.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:03Z",
    publishedAt: "2026-11-06T07:23:33Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633357887",
    shopifyId: "gid://shopify/Product/8473633357887",
    variantId: "gid://shopify/ProductVariant/44296314748991",
    handle: "home-decor-three-musketeers-vase",
    name: "Three Musketeers Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1699,
    originalPrice: 2100,
    discount: "19% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.40.41PM.png?v=1793967049",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.40.41PM.png?v=1793967049"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Three Musketeers Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:02Z",
    publishedAt: "2026-11-06T07:23:34Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633292351",
    shopifyId: "gid://shopify/Product/8473633292351",
    variantId: "gid://shopify/ProductVariant/44296314650687",
    handle: "home-decor-blue-basil-twirly-vase",
    name: "Blue Basil Twirly Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1600,
    originalPrice: 2e3,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.40.18PM.png?v=1793967026",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.40.18PM.png?v=1793967026"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Twirly, blue and a little bit playful. This crochet vase adds a pop of calm colour to desks and shelves, with no water or sunlight needed.Made stitch by stitch by our grandmother artisans in Surat. Small differences in shape are part of the handmade charm.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:01Z",
    publishedAt: "2026-11-06T07:23:34Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633194047",
    shopifyId: "gid://shopify/Product/8473633194047",
    variantId: "gid://shopify/ProductVariant/44296314486847",
    handle: "home-decor-lemon-long-bottom-vase",
    name: "Lemon Long Bottom Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1599,
    originalPrice: 2e3,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.54PM.png?v=1793967001",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.54PM.png?v=1793967001"
    ],
    colorSwatches: [
      "#FFF2A3",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Soft Yellow",
    description: "Bring handmade floral character to your space with the Lemon Long Bottom Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:00Z",
    publishedAt: "2026-11-06T07:23:34Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633128511",
    shopifyId: "gid://shopify/Product/8473633128511",
    variantId: "gid://shopify/ProductVariant/44296314388543",
    handle: "home-decor-evil-ghog-vase",
    name: "Van Gogh Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1999,
    originalPrice: 2500,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.25PM.png?v=1793966971",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.25PM.png?v=1793966971"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Evil Ghog Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:17:00Z",
    publishedAt: "2026-11-06T07:23:35Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633062975",
    shopifyId: "gid://shopify/Product/8473633062975",
    variantId: "gid://shopify/ProductVariant/44296314290239",
    handle: "home-decor-lily-s-fever-vase",
    name: "Lily's Fever Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 2350,
    originalPrice: 2950,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.05PM.png?v=1793966951",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.39.05PM.png?v=1793966951"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Lily's Fever Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:59Z",
    publishedAt: "2026-11-06T07:23:35Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473633030207",
    shopifyId: "gid://shopify/Product/8473633030207",
    variantId: "gid://shopify/ProductVariant/44296314191935",
    handle: "home-decor-forest-cactus-vase",
    name: "Forest Cactus Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1349,
    originalPrice: 1700,
    discount: "21% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.38.41PM.png?v=1793966928",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.38.41PM.png?v=1793966928"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Forest Cactus Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:58Z",
    publishedAt: "2026-11-06T07:23:36Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632931903",
    shopifyId: "gid://shopify/Product/8473632931903",
    variantId: "gid://shopify/ProductVariant/44296314093631",
    handle: "home-decor-fairy-vase",
    name: "Fairy Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.38.07PM.png?v=1793966893",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.38.07PM.png?v=1793966893"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Fairy Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:57Z",
    publishedAt: "2026-11-06T07:23:36Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632899135",
    shopifyId: "gid://shopify/Product/8473632899135",
    variantId: "gid://shopify/ProductVariant/44296314060863",
    handle: "home-decor-duckie-fairyland-vase",
    name: "Duckie Fairyland Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1550,
    originalPrice: 1950,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.37.44PM.png?v=1793966871",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.37.44PM.png?v=1793966871"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Duckie Fairyland Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:57Z",
    publishedAt: "2026-11-06T07:23:37Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632833599",
    shopifyId: "gid://shopify/Product/8473632833599",
    variantId: "gid://shopify/ProductVariant/44296313929791",
    handle: "home-decor-sunflower-valley-vase",
    name: "Sunflower Valley Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 2200,
    originalPrice: 2500,
    discount: "12% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.37.01PM.png?v=1793966832",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.37.01PM.png?v=1793966832"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Bring handmade floral character to your space with the Sunflower Valley Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:56Z",
    publishedAt: "2026-11-06T07:23:37Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632768063",
    shopifyId: "gid://shopify/Product/8473632768063",
    variantId: "gid://shopify/ProductVariant/44296313864255",
    handle: "home-decor-mini-sunflower-garden",
    name: "Mini Sunflower Garden",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1900,
    originalPrice: 2500,
    discount: "24% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.36.38PM.png?v=1793966808",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at5.36.38PM.png?v=1793966808"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Bring handmade floral character to your space with the Mini Sunflower Garden. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:55Z",
    publishedAt: "2026-11-06T07:23:38Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632702527",
    shopifyId: "gid://shopify/Product/8473632702527",
    variantId: "gid://shopify/ProductVariant/44296313765951",
    handle: "home-decor-pink-daisy-garden",
    name: "Pink Daisy Garden",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 2180,
    originalPrice: 2750,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.49.11PM.png?v=1793953157",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.49.11PM.png?v=1793953157"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Bring handmade floral character to your space with the Pink Daisy Garden. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:54Z",
    publishedAt: "2026-11-06T07:23:38Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632636991",
    shopifyId: "gid://shopify/Product/8473632636991",
    variantId: "gid://shopify/ProductVariant/44296313667647",
    handle: "home-decor-pastel-daisy-garden",
    name: "Pastel Daisy Garden",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 2180,
    originalPrice: 2750,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.47PM.png?v=1793953134",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.47PM.png?v=1793953134"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring handmade floral character to your space with the Pastel Daisy Garden. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:54Z",
    publishedAt: "2026-11-06T07:23:38Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632604223",
    shopifyId: "gid://shopify/Product/8473632604223",
    variantId: "gid://shopify/ProductVariant/44296313634879",
    handle: "home-decor-rose-valley-vase",
    name: "Rose Valley Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 2400,
    originalPrice: 3e3,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.23PM.png?v=1793953110",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.23PM.png?v=1793953110"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Bring handmade floral character to your space with the Rose Valley Vase. This crochet vase design is a statement d\xE9cor accent for shelves, desks, side tables or gifting.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:53Z",
    publishedAt: "2026-11-06T07:23:39Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473632538687",
    shopifyId: "gid://shopify/Product/8473632538687",
    variantId: "gid://shopify/ProductVariant/44296313503807",
    handle: "home-decor-3-pink-daisy-vase",
    name: "3 Pink Daisy Vase",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 1500,
    originalPrice: 1900,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.01PM.png?v=1793953087",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.48.01PM.png?v=1793953087"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Three pink crochet daisies, one cheerful vase. Pop it on your desk, shelf or bedside table and watch the room get happier. No watering, no wilting, ever.Crocheted by hand by our grandmother artisans in Surat, so every piece has its own little quirks.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots",
      "subtype-vases"
    ],
    createdAt: "2026-10-27T05:16:52Z",
    publishedAt: "2026-11-06T07:23:39Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631653951",
    shopifyId: "gid://shopify/Product/8473631653951",
    variantId: "gid://shopify/ProductVariant/44296312193087",
    handle: "home-decor-footballer-standee",
    name: "Footballer Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.38.26PM.png?v=1793952516",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.38.26PM.png?v=1793952516"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Footballer Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:42Z",
    publishedAt: "2026-11-06T07:23:45Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631588415",
    shopifyId: "gid://shopify/Product/8473631588415",
    variantId: "gid://shopify/ProductVariant/44296312094783",
    handle: "home-decor-naruto-standee",
    name: "Naruto Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.38.08PM.png?v=1793952495",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.38.08PM.png?v=1793952495"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Naruto Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:41Z",
    publishedAt: "2026-11-06T07:23:46Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631522879",
    shopifyId: "gid://shopify/Product/8473631522879",
    variantId: "gid://shopify/ProductVariant/44296311996479",
    handle: "home-decor-mario-standee",
    name: "Mario Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.37.48PM.png?v=1793952475",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.37.48PM.png?v=1793952475"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Mario Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:40Z",
    publishedAt: "2026-11-06T07:23:46Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631391807",
    shopifyId: "gid://shopify/Product/8473631391807",
    variantId: "gid://shopify/ProductVariant/44296311799871",
    handle: "home-decor-stitch-standee",
    name: "Stitch Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.37.10PM.png?v=1793952437",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.37.10PM.png?v=1793952437"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Stitch Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:38Z",
    publishedAt: "2026-11-06T07:23:47Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631326271",
    shopifyId: "gid://shopify/Product/8473631326271",
    variantId: "gid://shopify/ProductVariant/44296311701567",
    handle: "home-decor-iron-man-standee",
    name: "Iron Man Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.36.30PM.png?v=1793952396",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.36.30PM.png?v=1793952396"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Iron Man Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:37Z",
    publishedAt: "2026-10-27T05:16:38Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631260735",
    shopifyId: "gid://shopify/Product/8473631260735",
    variantId: "gid://shopify/ProductVariant/44296311603263",
    handle: "home-decor-captain-america-standee",
    name: "Captain America Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.35.54PM.png?v=1793952362",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.35.54PM.png?v=1793952362"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Captain America Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:36Z",
    publishedAt: "2026-10-27T05:16:37Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473631064127",
    shopifyId: "gid://shopify/Product/8473631064127",
    variantId: "gid://shopify/ProductVariant/44296310947903",
    handle: "home-decor-harry-potter-standee",
    name: "Harry Potter Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.34.48PM.png?v=1793952296",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.34.48PM.png?v=1793952296"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Harry Potter Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:34Z",
    publishedAt: "2026-10-27T05:16:35Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473630998591",
    shopifyId: "gid://shopify/Product/8473630998591",
    variantId: "gid://shopify/ProductVariant/44296310849599",
    handle: "home-decor-mickey-mouse-standee",
    name: "Mickey Mouse Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.34.27PM.png?v=1793952275",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.34.27PM.png?v=1793952275"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Mickey Mouse Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:33Z",
    publishedAt: "2026-10-27T05:16:34Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473630933055",
    shopifyId: "gid://shopify/Product/8473630933055",
    variantId: "gid://shopify/ProductVariant/44296310751295",
    handle: "home-decor-batman-standee",
    name: "Batman Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.33.52PM.png?v=1793952242",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.33.52PM.png?v=1793952242"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Batman Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:32Z",
    publishedAt: "2026-10-27T05:16:33Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473630769215",
    shopifyId: "gid://shopify/Product/8473630769215",
    variantId: "gid://shopify/ProductVariant/44296310521919",
    handle: "home-decor-cinderella-standee",
    name: "Cinderella Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.31.19PM.png?v=1793952088",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.31.19PM.png?v=1793952088"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Cinderella Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:30Z",
    publishedAt: "2026-10-27T05:16:31Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473630703679",
    shopifyId: "gid://shopify/Product/8473630703679",
    variantId: "gid://shopify/ProductVariant/44296310423615",
    handle: "home-decor-snoopy-standee",
    name: "Snoopy Standee",
    subtitle: "Handmade Crochet Home Decor",
    category: "Home Decor",
    rawCategory: "Home Decor",
    price: 999,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.30.53PM.png?v=1793952060",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.30.53PM.png?v=1793952060"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a playful character accent to a desk, shelf or gifting hamper with the Snoopy Standee. This handmade crochet standee is designed to bring a little charm to a favourite space.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-home-decor",
      "subtype-standees"
    ],
    createdAt: "2026-10-27T05:16:30Z",
    publishedAt: "2026-10-27T05:16:30Z",
    collectionHandles: [
      "home-decor"
    ]
  },
  {
    id: "gid://shopify/Product/8473630638143",
    shopifyId: "gid://shopify/Product/8473630638143",
    variantId: "gid://shopify/ProductVariant/44296310325311",
    handle: "flower-pots-mini-daisy-pot",
    name: "Mini Daisy Pot",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 220,
    originalPrice: 260,
    discount: "15% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TtJU_Tlg_1791261169764_yq66eplrjr3xbbs_9be259f7-6245-445e-aa4a-719b3acc75a8.jpg?v=1793949833",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TtJU_Tlg_1791261169764_yq66eplrjr3xbbs_9be259f7-6245-445e-aa4a-719b3acc75a8.jpg?v=1793949833",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/l6ytK-zK_X8Z20FT5IE_2026-09-29_1_b8dfcce1-66fd-4630-b6e5-3c57cee3a95f.jpg?v=1793949833",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TtJU_Tlg_1791261169764_yq66eplrjr3xbbs.jpg?v=1793078192",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/l6ytK-zK_X8Z20FT5IE_2026-09-29_1.jpg?v=1793078192"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Bring a fresh, sunny vibe to your desk, dashboard, or home decor with this handcrafted crocheted potted daisy. Carefully detailed, it features a crisp white bloom with a vibrant yellow center, supported by a slim green stem and leaves, set in rich brown soil and a warm tan textured pot.Ideal Compact Size: Perfectly proportioned at 4.5 inches tall to add a pop of joy to any small space.Zero Maintenance: Enjoy the uplifting beauty of a blooming daisy with no watering, sunlight, or upkeep needed!Charming Gift: An everlasting token of happiness and optimism\u2014ideal for friends, coworkers, or plant lovers.\u2022 Ideal Compact Size: Perfectly proportioned at 4.5 inches tall to add a pop of joy to any small space.\u2022 Zero Maintenance: Enjoy the uplifting beauty of a blooming daisy with no watering, sunlight, or upkeep needed!\u2022 Charming Gift: An everlasting token of happiness and optimism\u2014ideal for friends, coworkers, or plant lovers.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:29Z",
    publishedAt: "2026-11-06T07:23:50Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473630572607",
    shopifyId: "gid://shopify/Product/8473630572607",
    variantId: "gid://shopify/ProductVariant/44296310194239",
    handle: "flower-pots-mini-lavender-pot",
    name: "Mini Lavender Pot",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 220,
    originalPrice: 260,
    discount: "15% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__j7k_NlI_1791261164788_x77wa3b23cf7cat_98f81348-0d8c-4003-8b37-6ad3f74f18e6.jpg?v=1793949834",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__j7k_NlI_1791261164788_x77wa3b23cf7cat_98f81348-0d8c-4003-8b37-6ad3f74f18e6.jpg?v=1793949834",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__j7k_NlI_1791261164957_5gcj5q8rxwyxipf_5379b830-7b54-4e4d-8c4f-30a8396daaab.jpg?v=1793949834",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tvPdfUg0_B3TPSEWESZ_2026-09-29_1_48d4a5d6-948a-4c84-9ccf-be053b89f661.jpg?v=1793949834",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__j7k_NlI_1791261164788_x77wa3b23cf7cat.jpg?v=1793078192",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website__j7k_NlI_1791261164957_5gcj5q8rxwyxipf.jpg?v=1793078192",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tvPdfUg0_B3TPSEWESZ_2026-09-29_1.jpg?v=1793078191"
    ],
    colorSwatches: [
      "#E0BBE4",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pastel Lilac",
    description: "Bring a calm, charming aesthetic to your desk, bookshelf, or dashboard with this handcrafted crocheted potted lavender. Intricately crafted by hand, it showcases lush, textured purple sprigs bursting from soft green leaves, set in a rustic tan woven-style pot.Ideal Compact Size: Perfectly proportioned at 4.5 inches to fit seamlessly anywhere.Effortless Beauty: Enjoy everlasting lavender vibes\u2014no watering, sunlight, or wilting guaranteed!Everlasting Keepsake: Makes a sweet, meaningful gift for loved ones, office buddies, or anyone needing a pop of cozy color.\u2022 Ideal Compact Size: Perfectly proportioned at 4.5 inches to fit seamlessly anywhere.\u2022 Effortless Beauty: Enjoy everlasting lavender vibes\u2014no watering, sunlight, or wilting guaranteed!\u2022 Everlasting Keepsake: Makes a sweet, meaningful gift for loved ones, office buddies, or anyone needing a pop of cozy color.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:28Z",
    publishedAt: "2026-11-06T07:23:51Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473630408767",
    shopifyId: "gid://shopify/Product/8473630408767",
    variantId: "gid://shopify/ProductVariant/44296309964863",
    handle: "flower-pots-sunflower-mini-pot",
    name: "Sunflower Mini Pot",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 220,
    originalPrice: 260,
    discount: "15% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_haVo2o3z_1791261161323_eptyz88e4mex16m_cf22bad5-4ca5-4094-bf7f-a929a373f3ac.jpg?v=1793949836",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_haVo2o3z_1791261161323_eptyz88e4mex16m_cf22bad5-4ca5-4094-bf7f-a929a373f3ac.jpg?v=1793949836",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_haVo2o3z_1791261160916_j9lq1leit0nkja5_d3bd3314-fdef-41bc-a85b-27b5b8a299ff.jpg?v=1793949835",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Rie7oHix_ETXRSTNYP5_2026-09-29_1_199e5638-8cd9-4739-9679-b7e699b3dfb0.jpg?v=1793949835",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_haVo2o3z_1791261160916_j9lq1leit0nkja5.jpg?v=1793078190",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_haVo2o3z_1791261161323_eptyz88e4mex16m.jpg?v=1793078190",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Rie7oHix_ETXRSTNYP5_2026-09-29_1.jpg?v=1793078189"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Yellow",
    description: "\u2022 Material & Finish: Crafted Entirely From Soft Crochet Yarn, This Miniature Sunflower Pot Combines Tactile Texture With Vibrant Colour For A Charming Handmade Aesthetic.\u2022 Aesthetic Appeal: Presented In A Multicolor Finish, The Sunflower Mini Pot Brings The Warmth And Cheerfulness Of A Sunflower Into A Compact, Decorative Form.\u2022 Ergonomics & Usability: Designed To Sit Neatly On A Desk, Shelf, Or Display Surface, It Requires No Watering, Sunlight, Or Maintenance Of Any Kind.\u2022 Versatile Occasion: Ideal As A Desk Accessory, Shelf Decoration, Or Thoughtful Gift For Birthdays, Housewarmings, And Special Occasions.\u2022 Durable Construction: Unlike Live Plants Or Fresh Flowers, This Crochet Creation Retains Its Shape, Colour, And Appeal Indefinitely Without Any Upkeep.\u2022 Home Essential: A Delightful And Low-Maintenance Decorative Piece Handcrafted By Knotsnco In India, Sold As 1 Unit Per Pack.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:26Z",
    publishedAt: "2026-11-06T07:23:52Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473630343231",
    shopifyId: "gid://shopify/Product/8473630343231",
    variantId: "gid://shopify/ProductVariant/44296309866559",
    handle: "flower-pots-mini-rose-pot",
    name: "Mini Rose Pot",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 220,
    originalPrice: 260,
    discount: "15% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_lK_6TkHb_1791261163705_3tcj4ua1m67ul5x_5637382e-6afa-48bf-b491-2c99c2ba4191.jpg?v=1793949836",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_lK_6TkHb_1791261163705_3tcj4ua1m67ul5x_5637382e-6afa-48bf-b491-2c99c2ba4191.jpg?v=1793949836",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_lK_6TkHb_1791261163988_nik53v5fys6algi_c9c89e03-5519-4a90-94c3-0680a25f513b.jpg?v=1793949836",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/OtRiCFKe_AQW98FP8RX_2026-09-29_1_d9cc5117-821b-4be3-b559-c2215ab4bc74.jpg?v=1793949836",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_lK_6TkHb_1791261163705_3tcj4ua1m67ul5x.jpg?v=1793078189",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_lK_6TkHb_1791261163988_nik53v5fys6algi.jpg?v=1793078189",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/OtRiCFKe_AQW98FP8RX_2026-09-29_1.jpg?v=1793078189"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a bold splash of romantic charm to your desk, vanity, or home decor with this handcrafted crocheted potted red rose. Carefully detailed, it features a full, richly layered crimson rose bloom atop a sturdy stem with sage green leaves, rooted in a warm tan textured pot.Ideal Compact Size: Perfectly proportioned at 4.5 inches tall to fit seamlessly on any tabletop or dashboard.Forever Fresh: Enjoy the classic beauty of a blooming red rose with zero watering, sunlight, or wilting.Heartfelt Gift: An everlasting symbol of love and affection\u2014ideal for anniversaries, birthdays, or a sweet everyday surprise.\u2022 Ideal Compact Size: Perfectly proportioned at 4.5 inches tall to fit seamlessly on any tabletop or dashboard.\u2022 Forever Fresh: Enjoy the classic beauty of a blooming red rose with zero watering, sunlight, or wilting.\u2022 Heartfelt Gift: An everlasting symbol of love and affection\u2014ideal for anniversaries, birthdays, or a sweet everyday surprise.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:25Z",
    publishedAt: "2026-11-06T07:23:53Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473630113855",
    shopifyId: "gid://shopify/Product/8473630113855",
    variantId: "gid://shopify/ProductVariant/44296309506111",
    handle: "flower-pots-lotus-pot",
    name: "Lotus Pot 6inch",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 1e3,
    originalPrice: 1250,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_INJ8CYwF_1791261129050_t23x12y0o5x1sxc.jpg?v=1793949838",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_INJ8CYwF_1791261129050_t23x12y0o5x1sxc.jpg?v=1793949838",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_INJ8CYwF_1791261131333_t5pf6tavljt99xs.jpg?v=1793949839",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Lu8Cmbxi_QMUWH970G1_2026-09-29_1.jpg?v=1793949838"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Multi",
    description: "Product Name:Lotus PotCategory \u2013 Crochet BouquetMaterial(s): yarnDimensions / Size:Color / Design / Variant:Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201DIdeal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.Why It\u2019s Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.Features / HighlightsHandmade & handcraftedDurable & long-lastingEco-friendly materialsGift-ready packaging (if applicable)Unique / personalized design options\u2022 Product Name: Lotus Pot\u2022 Feature: Category \u2013 Crochet Bouquet\u2022 Material(S): yarn\u2022 Handmade Features / Craftsmanship: 100% handcrafted by artisans from Surat\u201D, \u201Cstitched knot-by-knot, not machine-made\u201D\u2022 Ideal For / Use Case: gifting, home decor, everyday use, festive occasions, etc.\u2022 Why It\u2019S Special: \u201Ceverlasting bouquet \u2014 never wilts\u201D, \u201Ceco-friendly and sustainable\u201D, \u201Ccustomisable colours\u201D, \u201Csupports local artisans\u201D, etc.\u2022 Care Instructions: hand-wash gently with mild detergent, keep away from sharp objects, dry naturally, avoid direct sunlight for dyed yarns, etc.\u2022 Customization Options: \u201Cchoose your own bouquet colours\u201D, \u201Cadd a name tag\u201D, \u201Crequest size variant\u201D, etc.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:22Z",
    publishedAt: "2026-11-06T07:23:55Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473629818943",
    shopifyId: "gid://shopify/Product/8473629818943",
    variantId: "gid://shopify/ProductVariant/44296309080127",
    handle: "flower-pots-red-rose-pot",
    name: "Red Rose Pot",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1_50c65584-7dad-4a47-988f-5fe7349b76dd.jpg?v=1793949840",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1_50c65584-7dad-4a47-988f-5fe7349b76dd.jpg?v=1793949840",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_L74BINZ8DD_2026-09-29_2_47d4fe23-acb5-4de6-9faa-be1b5968367c.jpg?v=1793949840",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_19IT0WSDE4_2026-09-29_3_5b9b78b5-6361-4b43-8d76-18c1b8fcf9c6.jpg?v=1793949840",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_TOCR5HPCZ8_2026-09-29_1.jpg?v=1793078182",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_L74BINZ8DD_2026-09-29_2.jpg?v=1793078181",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/KwxIcT8S_19IT0WSDE4_2026-09-29_3.jpg?v=1793078182"
    ],
    colorSwatches: [
      "#641623",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Celebrate simplicity and love with this Handmade One Red Rose Crochet Pot \u2014 a beautifully crafted decor piece that combines the charm of crochet artistry with the timeless elegance of a red rose. Carefully handmade with soft yarn and intricate detailing, this adorable mini rose pot adds warmth and personality to any space.Featuring a single vibrant red crochet rose placed in a cute decorative pot, it makes a perfect symbol of love, appreciation, and affection. Unlike real flowers, this crochet rose stays fresh forever, making it a meaningful keepsake for your loved ones.Perfect for desks, shelves, bedside tables, workspaces, or gifting on special occasions like birthdays, anniversaries, Valentine\u2019s Day, or friendship celebrations.FeaturesHandmade crochet single red rose designSoft yarn with detailed craftsmanshipCute and compact decorative potLong-lasting, maintenance-free floral decorPerfect gift for loved ones and special occasionsAdd a touch of handmade beauty and everlasting love to your decor with this One Red Rose Crochet Pot \u2014 small, elegant, and made with care.\u2022 Feature: Handmade crochet single red rose design\u2022 Feature: Soft yarn with detailed craftsmanship\u2022 Feature: Cute and compact decorative pot\u2022 Long: lasting, maintenance-free floral decor\u2022 Feature: Perfect gift for loved ones and special occasions",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:18Z",
    publishedAt: "2026-10-27T05:16:19Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473629425727",
    shopifyId: "gid://shopify/Product/8473629425727",
    variantId: "gid://shopify/ProductVariant/44296308326463",
    handle: "flower-pots-single-tulip-pot-pink",
    name: "Single Tulip Pot (Pink)",
    subtitle: "Handmade Crochet Flower Pots",
    category: "Flower Pots",
    rawCategory: "Flower Pots",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va_48243969-bf74-431e-9e1d-0f3e7e92041b.jpg?v=1793949844",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va_48243969-bf74-431e-9e1d-0f3e7e92041b.jpg?v=1793949844",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261140090_f9sp6l6r6j6gb5h_1d83fac1-a1c0-4fb7-8373-daffa9e4cd34.jpg?v=1793949843",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/XlpsvXQr_DMUKNWJU3L_2026-09-29_1_311f47a8-0f6e-4f2f-8726-8773776877e0.jpg?v=1793949843",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261137655_r3ws72hdfmsw1va.jpg?v=1793078178",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_MbTBGwFQ_1791261140090_f9sp6l6r6j6gb5h.jpg?v=1793078178",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/XlpsvXQr_DMUKNWJU3L_2026-09-29_1.jpg?v=1793078177"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Festive Gifting",
      "Birthdays"
    ],
    color: "Pink",
    description: "Brighten up your desk or living space with our Blushing Tulip Potted Crochet Companion! \u{1F337}\u2728 Handcrafted with soft, premium yarn, this charming piece features a sweet pink tulip bloom with a curved green leaf, set neatly inside a textured cream scalloped pot. Compact, adorable, and completely maintenance-free, it brings a cozy touch of everlasting spring to any room. \u{1F496}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-flower-pots"
    ],
    createdAt: "2026-10-27T05:16:14Z",
    publishedAt: "2026-10-27T05:16:14Z",
    collectionHandles: [
      "flower-pots"
    ]
  },
  {
    id: "gid://shopify/Product/8473629130815",
    shopifyId: "gid://shopify/Product/8473629130815",
    variantId: "gid://shopify/ProductVariant/44296307867711",
    handle: "keychains-and-bag-charms-duckie-keychain",
    name: "Duckie Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 329,
    originalPrice: 410,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Dljrz98__2MWVTDGNK7_2026-09-29_2_7bc691ad-abb7-4100-9dac-8252955ead3d.jpg?v=1793949845",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Dljrz98__2MWVTDGNK7_2026-09-29_2_7bc691ad-abb7-4100-9dac-8252955ead3d.jpg?v=1793949845",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Dljrz98__46PRLC8NMW_2026-09-29_1_50b81923-1696-42fd-8feb-503b7752f730.jpg?v=1793949845",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Dljrz98__46PRLC8NMW_2026-09-29_1.jpg?v=1793078173",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Dljrz98__2MWVTDGNK7_2026-09-29_2.jpg?v=1793078173"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A Crochet Duckie Keychain is a cute, handcrafted accessory made with soft yarn, designed in the shape of an adorable little duck. Lightweight and durable, it\u2019s perfect for adding a fun, quirky touch to keys, bags, or backpacks. Its playful design and handmade charm make it a great gifting option and a delightful everyday companion \u{1F425}\u{1F9F6}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:09Z",
    publishedAt: "2026-10-27T05:16:10Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473629065279",
    shopifyId: "gid://shopify/Product/8473629065279",
    variantId: "gid://shopify/ProductVariant/44296307769407",
    handle: "keychains-and-bag-charms-jelly-fish-keychain",
    name: "Jellyfish Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/7wFFoO53_GZLU06JLK4_2026-09-29_2.jpg?v=1793949845",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/7wFFoO53_GZLU06JLK4_2026-09-29_2.jpg?v=1793949845",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/7wFFoO53_PLZS8K7XKX_2026-09-29_1.jpg?v=1793949845"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a cute and playful touch to your collection with our Handcrafted Pink Jellyfish Crochet. Made with soft yarn and delicate crochet detailing, this adorable jellyfish features a charming pink colour and a fun, whimsical design. \u{1FA77}\u{1FABC}\u2728Colour: PinkPerfect for: Gifting, room decor, desk decor, kids\u2019 gifting, cute surprises, hampers & plushie collections.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:09Z",
    publishedAt: "2026-11-06T07:24:03Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628999743",
    shopifyId: "gid://shopify/Product/8473628999743",
    variantId: "gid://shopify/ProductVariant/44296307671103",
    handle: "keychains-and-bag-charms-snoopy-with-heart",
    name: "Snoopy with Heart",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.55PM.png?v=1793951460",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.55PM.png?v=1793951460"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Snoopy with Heart. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:08Z",
    publishedAt: "2026-11-06T07:24:03Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628934207",
    shopifyId: "gid://shopify/Product/8473628934207",
    variantId: "gid://shopify/ProductVariant/44296307572799",
    handle: "keychains-and-bag-charms-pink-bonnet-duckling",
    name: "Pink Bonnet Duckling",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 450,
    originalPrice: 560,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.31PM.png?v=1793951438",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.31PM.png?v=1793951438"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a little handmade character to your everyday essentials with the Pink Bonnet Duckling. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:07Z",
    publishedAt: "2026-11-06T07:24:04Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628868671",
    shopifyId: "gid://shopify/Product/8473628868671",
    variantId: "gid://shopify/ProductVariant/44296307474495",
    handle: "keychains-and-bag-charms-cloud-keychain",
    name: "Cloud Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 150,
    originalPrice: 190,
    discount: "21% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.06PM.png?v=1793951412",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.20.06PM.png?v=1793951412"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Cloud Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:06Z",
    publishedAt: "2026-11-06T07:24:04Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628803135",
    shopifyId: "gid://shopify/Product/8473628803135",
    variantId: "gid://shopify/ProductVariant/44296307376191",
    handle: "keychains-and-bag-charms-couple-whale-magnetic",
    name: "Couple Whale Keychain Magnetic",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 399,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EiuIirtl_JV4BL4NDMK_2026-09-29_2.jpg?v=1793949847",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EiuIirtl_JV4BL4NDMK_2026-09-29_2.jpg?v=1793949847",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/EiuIirtl_9R4QV5YBYX_2026-09-29_1.jpg?v=1793949848"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "An adorable handmade crochet whale keychain crafted with fine detailing. Soft, lightweight, and durable, it adds a playful ocean-inspired charm to your keys, bags, or backpacks\u2014perfect as a cute everyday accessory or gift. \u{1F433}\u{1F9F6}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:05Z",
    publishedAt: "2026-11-06T07:24:05Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628737599",
    shopifyId: "gid://shopify/Product/8473628737599",
    variantId: "gid://shopify/ProductVariant/44296307277887",
    handle: "keychains-and-bag-charms-coffee-white-cup",
    name: "Coffee (White Cup)",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.19.19PM.png?v=1793951365",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.19.19PM.png?v=1793951365"
    ],
    colorSwatches: [
      "#FFFFFF",
      "#78350F"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "White",
    description: "Add a little handmade character to your everyday essentials with the Coffee (White Cup). This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:05Z",
    publishedAt: "2026-11-06T07:24:05Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628704831",
    shopifyId: "gid://shopify/Product/8473628704831",
    variantId: "gid://shopify/ProductVariant/44296307212351",
    handle: "keychains-and-bag-charms-bow-keychain",
    name: "Bow Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/s4_hZjRx_VN4LICXVB0_2026-09-29_1.jpg?v=1793949849",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/s4_hZjRx_VN4LICXVB0_2026-09-29_1.jpg?v=1793949849",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/s4_hZjRx_VTHCOGP9RG_2026-09-29_2.jpg?v=1793949849"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A Crochet Bow Keychain is a cute, handcrafted accessory made with soft yarn, designed in the shape of a delicate bow. Lightweight and durable, it adds a charming, elegant touch to keys, bags, or pouches. Perfect for everyday use or gifting, its handmade texture and playful design make it a sweet and stylish add-on \u{1F380}\u{1F9F6}\u2728Quantity: 1 piece. Sold individually.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:04Z",
    publishedAt: "2026-11-06T07:24:06Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628639295",
    shopifyId: "gid://shopify/Product/8473628639295",
    variantId: "gid://shopify/ProductVariant/44296307114047",
    handle: "keychains-and-bag-charms-evil-eye-keychain",
    name: "Evil Eye Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 199,
    originalPrice: 240,
    discount: "17% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_dJaCt0IE_1791261170685_xm6k8gwhkpw7udk_d994ec48-b31a-4ab1-9628-d09e2a333401.jpg?v=1793949850",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_dJaCt0IE_1791261170685_xm6k8gwhkpw7udk_d994ec48-b31a-4ab1-9628-d09e2a333401.jpg?v=1793949850",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_dJaCt0IE_1791261170704_h6rvrz6kckux2ij_c5791fe6-679b-404a-a72f-e09081aa7bee.jpg?v=1793949850",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NkgnPZX1_IV7VTOVWA7_2026-09-29_1_a6ea56ac-f5fc-4063-b84c-b0a2d879e335.jpg?v=1793949850",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_dJaCt0IE_1791261170685_xm6k8gwhkpw7udk.jpg?v=1793078167",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_dJaCt0IE_1791261170704_h6rvrz6kckux2ij.jpg?v=1793078167",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/NkgnPZX1_IV7VTOVWA7_2026-09-29_1.jpg?v=1793078166"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A Crochet Evil Eye Keychain is a handcrafted accessory made with soft yarn, designed in the iconic evil eye motif believed to ward off negativity and bring protection. Lightweight and durable, it\u2019s perfect for keys, bags, or wallets. With its blend of tradition and handmade charm, it makes a meaningful and stylish everyday accessory \u{1F9FF}\u{1F9F6}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:03Z",
    publishedAt: "2026-10-27T05:16:04Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628540991",
    shopifyId: "gid://shopify/Product/8473628540991",
    variantId: "gid://shopify/ProductVariant/44296306819135",
    handle: "keychains-and-bag-charms-heart-keychain",
    name: "Heart Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "POPULAR",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.18.34PM.png?v=1793951319",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.18.34PM.png?v=1793951319"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Heart Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:02Z",
    publishedAt: "2026-11-06T07:24:07Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628475455",
    shopifyId: "gid://shopify/Product/8473628475455",
    variantId: "gid://shopify/ProductVariant/44296306720831",
    handle: "keychains-and-bag-charms-puffy-daisy",
    name: "Puffy Daisy Keychain - Pack of 3",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 120,
    originalPrice: 150,
    discount: "20% OFF",
    badge: "52% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/SIrpldXU_ZILHL8YTMT_2026-09-29_1.jpg?v=1793949850",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/SIrpldXU_ZILHL8YTMT_2026-09-29_1.jpg?v=1793949850",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/SIrpldXU_6NQ8XEBVZN_2026-09-29_2.jpg?v=1793949851"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A handmade crochet PUFFY DAISY keychain crafted from soft, durable yarn, shaped into a neat five-point star with clean stitching and a cozy texture. Lightweight yet sturdy, it\u2019s attached to a secure metal keyring, making it perfect for keys, backpacks, purses, or as a sweet handmade gift and colorful accessory. \u2B50",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:01Z",
    publishedAt: "2026-11-06T07:24:07Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628409919",
    shopifyId: "gid://shopify/Product/8473628409919",
    variantId: "gid://shopify/ProductVariant/44296306655295",
    handle: "keychains-and-bag-charms-star-keychain",
    name: "Star Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/O0uUcwbA_UMW4LB7LRP_2026-09-29_1.jpg?v=1793949851",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/O0uUcwbA_UMW4LB7LRP_2026-09-29_1.jpg?v=1793949851",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/O0uUcwbA_5FMKJPEOMF_2026-09-29_2.jpg?v=1793949851"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A handmade crochet star keychain crafted from soft, durable yarn, shaped into a neat five-point star with clean stitching and a cozy texture. Lightweight yet sturdy, it\u2019s attached to a secure metal keyring, making it perfect for keys, backpacks, purses, or as a sweet handmade gift and colorful accessory. \u2B50Quantity: 1 piece. Sold individually.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:01Z",
    publishedAt: "2026-11-06T07:24:08Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628344383",
    shopifyId: "gid://shopify/Product/8473628344383",
    variantId: "gid://shopify/ProductVariant/44296306556991",
    handle: "keychains-and-bag-charms-morpankh",
    name: "Crochet Mor Phankh - Pack of 2",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vHJkPokh_YLJF6Q53VJ_2026-09-29_1.jpg?v=1793949852",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vHJkPokh_YLJF6Q53VJ_2026-09-29_1.jpg?v=1793949852",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/vHJkPokh_F11PS0NWT4_2026-09-29_3.jpg?v=1793949852"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A handmade crochet Mor Phankh inspired by the elegant peacock feather, crafted with fine yarn and detailed stitching to capture its graceful shape and vibrant look\u2014perfect for decor, gifting, or spiritual use. \u{1F99A}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:16:00Z",
    publishedAt: "2026-11-06T07:24:09Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628278847",
    shopifyId: "gid://shopify/Product/8473628278847",
    variantId: "gid://shopify/ProductVariant/44296306425919",
    handle: "keychains-and-bag-charms-sunflower-charm",
    name: "Sunflower Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 190,
    originalPrice: 240,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iMAwN0wM_ZSRL10SPMT_2026-09-29_1_4a5a721e-baee-4ffe-8d1b-8ed77819f6eb.jpg?v=1793949852",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iMAwN0wM_ZSRL10SPMT_2026-09-29_1_4a5a721e-baee-4ffe-8d1b-8ed77819f6eb.jpg?v=1793949852",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iMAwN0wM_HMKY6KIH52_2026-09-29_2_d65d1367-0e23-4eac-b653-f012403ab09a.jpg?v=1793949852",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iMAwN0wM_ZSRL10SPMT_2026-09-29_1.jpg?v=1793078163",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/iMAwN0wM_HMKY6KIH52_2026-09-29_2.jpg?v=1793078162"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Yellow",
    description: "A Crochet Sunflower Charm is a small, handcrafted accessory inspired by the bright and cheerful beauty of a sunflower. Made with soft yarn and detailed stitching, it features vibrant yellow petals, a textured brown center, and a neat finish that gives it a cute and elegant look. Lightweight and durable, it can be used as a keychain, bag charm, car accessory, or even as a decorative add-on for gifts.Unlike real flowers, this crochet sunflower charm never fades, making it a long-lasting symbol of happiness, positivity, and warmth. \u{1F33B}",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:59Z",
    publishedAt: "2026-10-27T05:16:00Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628147775",
    shopifyId: "gid://shopify/Product/8473628147775",
    variantId: "gid://shopify/ProductVariant/44296306229311",
    handle: "keychains-and-bag-charms-mini-chick",
    name: "Mini Chick",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 220,
    originalPrice: 280,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.16.10PM.png?v=1793951176",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.16.10PM.png?v=1793951176"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Mini Chick. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:57Z",
    publishedAt: "2026-11-06T07:24:10Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473628049471",
    shopifyId: "gid://shopify/Product/8473628049471",
    variantId: "gid://shopify/ProductVariant/44296306098239",
    handle: "keychains-and-bag-charms-virat-kohli-keychain",
    name: "Virat Kohli Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tqrEhw4R_RAG29Z4E13_2026-09-29_2_8afecdcc-11ef-4f63-93cf-51f7f084843c.jpg?v=1794494972",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tqrEhw4R_RAG29Z4E13_2026-09-29_2_8afecdcc-11ef-4f63-93cf-51f7f084843c.jpg?v=1794494972",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tqrEhw4R_V9LQU8IGE1_2026-09-29_1.jpg?v=1793078160",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/tqrEhw4R_RAG29Z4E13_2026-09-29_2.jpg?v=1793078160"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Celebrate your love for cricket with our Virat Kohli-inspired Crochet Keychain. Crafted with soft yarn and detailed crochet work, this cute and lightweight keychain is perfect for adding a fun cricket-inspired touch to your keys, bags, or backpacks. \u{1F3CF}\u2728Perfect for: Cricket fans, gifting, keychains, backpacks, return gifts, hampers & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:56Z",
    publishedAt: "2026-10-27T05:15:57Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627983935",
    shopifyId: "gid://shopify/Product/8473627983935",
    variantId: "gid://shopify/ProductVariant/44296305999935",
    handle: "keychains-and-bag-charms-rohit-sharma-keychain",
    name: "Rohit Sharma Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 500,
    originalPrice: 630,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.01.30PM.png?v=1796369498",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-12-04at1.01.30PM.png?v=1796369498"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Rohit Sharma Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:56Z",
    publishedAt: "2026-11-06T07:24:11Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627918399",
    shopifyId: "gid://shopify/Product/8473627918399",
    variantId: "gid://shopify/ProductVariant/44296305901631",
    handle: "keychains-and-bag-charms-cigarette-keychain",
    name: "Cigarette Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 300,
    discount: "17% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fra7qOlN_MDM751VDIC_2026-09-29_2_537ef5b5-ee03-4cde-9883-642c87f86c4f.jpg?v=1793949855",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fra7qOlN_MDM751VDIC_2026-09-29_2_537ef5b5-ee03-4cde-9883-642c87f86c4f.jpg?v=1793949855",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fra7qOlN_XXM29OZYRO_2026-09-29_1_4c1ba97a-654d-47b1-b6a3-369ccaf739de.jpg?v=1793949855",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fra7qOlN_XXM29OZYRO_2026-09-29_1.jpg?v=1793078158",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Fra7qOlN_MDM751VDIC_2026-09-29_2.jpg?v=1793078158"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "\u2022 Material & Construction: Crafted From Soft Crochet Yarn, This Cigarette Keychain Is Handmade With Care, Resulting In A Tactile, Lightweight Charm That Stands Out From Conventional Metal Or Plastic Keychains.\u2022 Stylish Design: Featuring A Playful Cigarette-Inspired Form Rendered Entirely In Crochet, This Piece Brings A Quirky, Conversation-Starting Aesthetic To Keys, Bags, And Backpacks.\u2022 Versatile Occasion: Compact And Easy To Attach, It Works Equally Well As An Everyday Key Fob, A Bag Charm, Or A Fun Accent Clipped To A Backpack Or Purse.\u2022 Ideal For: An Ideal Pick For Small Gifting Moments, This One-Of-A-Kind Charm Suits Anyone With An Offbeat Sense Of Style Or A Love For Handmade Collectibles.\u2022 Quality Assurance: Made In India By Knotsnco, Each Piece Is A Product Of Skilled Crochet Craftsmanship, Ensuring A Finished Look That Is Both Durable And Characterful.\u2022 Variety & Options: Available In Multicolor, This Keychain Adds A Lively Burst Of Color To Any Accessory Collection And Is Supplied As One Piece Per Pack.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:55Z",
    publishedAt: "2026-10-27T05:15:55Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627852863",
    shopifyId: "gid://shopify/Product/8473627852863",
    variantId: "gid://shopify/ProductVariant/44296305803327",
    handle: "keychains-and-bag-charms-spiderman-keychain",
    name: "Spiderman Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 400,
    originalPrice: 500,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.15.09PM.png?v=1793951115",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.15.09PM.png?v=1793951115"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Spiderman Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:54Z",
    publishedAt: "2026-11-06T07:24:12Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627787327",
    shopifyId: "gid://shopify/Product/8473627787327",
    variantId: "gid://shopify/ProductVariant/44296305705023",
    handle: "keychains-and-bag-charms-camera-keychain",
    name: "Crochet Camera Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dFkYmttV_OLJVB6BVUP_2026-09-29_1.jpg?v=1793949856",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dFkYmttV_OLJVB6BVUP_2026-09-29_1.jpg?v=1793949856",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/dFkYmttV_LEUGSTBZ3A_2026-09-29_2.jpg?v=1793949856"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Meet the perfect everyday companion for photography lovers \u2014 the Camera Lens Keychain. Designed for photographers, camera enthusiasts, and creators who live behind the lens, this miniature camera-inspired accessory adds personality to your keys, backpack, camera bag, or workspace.Crafted with attention to detail, the keychain features a realistic lens-style design that captures the essence of professional photography gear in a compact, stylish form. Lightweight yet durable, it\u2019s ideal for daily use and makes a subtle statement about your passion for capturing moments.Whether you\u2019re a professional photographer, content creator, traveler, or someone who simply loves cameras, this keychain is a fun and functional collectible that keeps your passion close at hand. It also makes a thoughtful gift for birthdays, holidays, photography students, or anyone obsessed with cameras and creativity.FeaturesRealistic camera lens inspired designCompact, lightweight, and durablePerfect for keys, backpacks, camera bags, and accessoriesGreat gift for photographers and camera enthusiastsStylish collectible for creators and travelersCarry your love for photography everywhere because every detail deserves to be captured.\u2022 Feature: Realistic camera lens inspired design\u2022 Feature: Compact, lightweight, and durable\u2022 Feature: Perfect for keys, backpacks, camera bags, and accessories\u2022 Feature: Great gift for photographers and camera enthusiasts\u2022 Feature: Stylish collectible for creators and travelers",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:53Z",
    publishedAt: "2026-11-06T07:24:13Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627656255",
    shopifyId: "gid://shopify/Product/8473627656255",
    variantId: "gid://shopify/ProductVariant/44296305311807",
    handle: "keychains-and-bag-charms-mushroom-head",
    name: "Mushroom Head",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/epIVTZqE_9J75VCXC0G_2026-09-29_1.jpg?v=1793949857",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/epIVTZqE_9J75VCXC0G_2026-09-29_1.jpg?v=1793949857"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a cute, quirky touch to your keys and bags with our Mushroom Head Crochet Keychain. Carefully handcrafted with soft yarn, this adorable mushroom-inspired charm features a fun and playful design that instantly adds personality to any accessory.Lightweight and easy to carry, it\u2019s a perfect little handmade accessory for anyone who loves cute, whimsical, and aesthetic designs. \u{1F344}\u2728Perfect for: Keys, handbags, backpacks, gifting, return gifts, hampers & cute accessories.Quantity: 1 piece. Sold individually.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:51Z",
    publishedAt: "2026-11-06T07:24:14Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627590719",
    shopifyId: "gid://shopify/Product/8473627590719",
    variantId: "gid://shopify/ProductVariant/44296305213503",
    handle: "keychains-and-bag-charms-strawberry-daisy",
    name: "Strawberry Daisy Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 430,
    discount: "19% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_RcnLZb3m_1791261134213_bc329rzsu5phx7c.jpg?v=1793949858",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_RcnLZb3m_1791261134213_bc329rzsu5phx7c.jpg?v=1793949858",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_RcnLZb3m_1791261134452_yp4nuzd25l5f605.jpg?v=1793949858",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/g3hBeo5g_RMYLVPL9Y5_2026-09-29_1.jpg?v=1793949858"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a sweet and playful touch to your keys or bags with our Strawberry Daisy Crochet Keychain. Featuring an adorable strawberry design paired with a delicate daisy detail, this handmade charm combines fruity cuteness with a fresh floral touch.Lightweight, colourful, and easy to carry, it makes a perfect little accessory or thoughtful gift for someone who loves cute and aesthetic handmade pieces. \u{1F353}\u{1F33C}\u2728Perfect for: Keys, handbags, backpacks, gifting, return gifts, hampers & cute accessories.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:51Z",
    publishedAt: "2026-11-06T07:24:15Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627525183",
    shopifyId: "gid://shopify/Product/8473627525183",
    variantId: "gid://shopify/ProductVariant/44296305115199",
    handle: "keychains-and-bag-charms-bhole-damru-keychain",
    name: "Shivji Damru",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 450,
    originalPrice: 560,
    discount: "20% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yGf074VF_56FCLELGLQ_2026-09-29_1.jpg?v=1793949858",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/yGf074VF_56FCLELGLQ_2026-09-29_1.jpg?v=1793949858",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_EbYk3MMq_1791261159688_u4r0fpf4q20x7nc.jpg?v=1793949861",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_EbYk3MMq_1791261159965_ksexrggj1z8hjk0.jpg?v=1793949859"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Carry a little piece of devotion wherever you go with our Handcrafted Crochet Bhole Baba Damru Keychain. Inspired by the traditional damru associated with Lord Shiva, this cute handmade keychain combines spiritual charm with detailed crochet craftsmanship.Lightweight and easy to attach to keys, bags, or gifting hampers, it makes a meaningful and unique keepsake for devotees and loved ones. \u{1F941}\u{1F549}\uFE0F\u2728Perfect for: Keys, bags, return gifts, festive gifting, spiritual hampers, devotional gifting & special occasions.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:50Z",
    publishedAt: "2026-11-06T07:24:15Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627459647",
    shopifyId: "gid://shopify/Product/8473627459647",
    variantId: "gid://shopify/ProductVariant/44296304984127",
    handle: "keychains-and-bag-charms-mini-penguin",
    name: "Mini Penguin Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167432_2ekupxrps6ykckj.jpg?v=1793949860",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167432_2ekupxrps6ykckj.jpg?v=1793949860",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_TpmXihBW_1791261167458_j3kgqq6g5bvdqnu.jpg?v=1793949859",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/32qUH98E_N26DZV3HUG_2026-09-29_1.jpg?v=1793949859"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Meet your new pocket-sized companion: the Penguin Crochet Keychain \u2014 a delightful blend of charm, craftsmanship, and personality.Handcrafted with soft, high-quality yarn, this adorable penguin features intricate stitching that brings out its tiny wings, rounded belly, and signature black-and-white pattern. Its compact size makes it perfect for carrying wherever you go, whether clipped to your keys, backpack, purse, or even used as a cute decorative accent.Designed with durability in mind, the sturdy metal keyring ensures your little penguin stays securely by your side through daily adventures. Lightweight yet eye-catching, it adds a playful touch without adding bulk.Perfect as a thoughtful gift or a personal treat, this crochet penguin keychain brings warmth and whimsy to everyday essentials because even the smallest accessories can spark joy.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:49Z",
    publishedAt: "2026-11-06T07:24:16Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627394111",
    shopifyId: "gid://shopify/Product/8473627394111",
    variantId: "gid://shopify/ProductVariant/44296304885823",
    handle: "keychains-and-bag-charms-coffee-keychain",
    name: "Coffee Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.13.18PM.png?v=1793951004",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.13.18PM.png?v=1793951004"
    ],
    colorSwatches: [
      "#78350F",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Brown",
    description: "Add a little handmade character to your everyday essentials with the Coffee Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:48Z",
    publishedAt: "2026-11-06T07:24:17Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627328575",
    shopifyId: "gid://shopify/Product/8473627328575",
    variantId: "gid://shopify/ProductVariant/44296304754751",
    handle: "keychains-and-bag-charms-tulip-keychain",
    name: "Tulip Keychain",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 200,
    originalPrice: 250,
    discount: "20% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.12.52PM.png?v=1793950977",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.12.52PM.png?v=1793950977"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Tulip Keychain. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:47Z",
    publishedAt: "2026-11-06T07:24:17Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627263039",
    shopifyId: "gid://shopify/Product/8473627263039",
    variantId: "gid://shopify/ProductVariant/44296304656447",
    handle: "keychains-and-bag-charms-long-neck-goose",
    name: "Long-Neck Goose",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 450,
    originalPrice: 560,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.12.01PM.png?v=1793950927",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.12.01PM.png?v=1793950927"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Long-Neck Goose. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:47Z",
    publishedAt: "2026-11-06T07:24:17Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627197503",
    shopifyId: "gid://shopify/Product/8473627197503",
    variantId: "gid://shopify/ProductVariant/44296304492607",
    handle: "keychains-and-bag-charms-octopus-keychain-yellow",
    name: "Octopus Keychain (Yellow)",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "50% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/cb-DhXSj_ZIV115ZAK1_2026-09-29_2_9b46a621-3cf1-42f6-969f-e9c085452bdd.jpg?v=1793949861",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/cb-DhXSj_ZIV115ZAK1_2026-09-29_2_9b46a621-3cf1-42f6-969f-e9c085452bdd.jpg?v=1793949861",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/cb-DhXSj_LHHE9DM0E9_2026-09-29_1_969f9184-2853-4e05-86b3-2de9f2b40858.jpg?v=1793949861",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/cb-DhXSj_LHHE9DM0E9_2026-09-29_1.jpg?v=1793078149",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/cb-DhXSj_ZIV115ZAK1_2026-09-29_2.jpg?v=1793078148"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Yellow",
    description: "A crochet octopus keychain is a small, handmade accessory crafted with yarn, featuring a cute octopus design with tiny tentacles and a soft, textured finish. Lightweight and durable, it\u2019s perfect for adding a playful, handcrafted charm to keys, bags, or pouches.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:46Z",
    publishedAt: "2026-10-27T05:15:46Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627131967",
    shopifyId: "gid://shopify/Product/8473627131967",
    variantId: "gid://shopify/ProductVariant/44296304427071",
    handle: "keychains-and-bag-charms-octopus-keychain-blue",
    name: "Octopus Keychain (Blue)",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.11.19PM.png?v=1793950885",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.11.19PM.png?v=1793950885"
    ],
    colorSwatches: [
      "#BAE6FD",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Sky Blue",
    description: "Add a little handmade character to your everyday essentials with the Octopus Keychain (Blue). This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:45Z",
    publishedAt: "2026-11-06T07:24:18Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627066431",
    shopifyId: "gid://shopify/Product/8473627066431",
    variantId: "gid://shopify/ProductVariant/44296304328767",
    handle: "keychains-and-bag-charms-octopus-keychain-pink",
    name: "Octopus Keychain (Pink)",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 250,
    originalPrice: 310,
    discount: "19% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.10.45PM.png?v=1793950851",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.10.45PM.png?v=1793950851"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Pink",
    description: "Add a little handmade character to your everyday essentials with the Octopus Keychain (Pink). This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:44Z",
    publishedAt: "2026-11-06T07:24:19Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473627000895",
    shopifyId: "gid://shopify/Product/8473627000895",
    variantId: "gid://shopify/ProductVariant/44296304197695",
    handle: "keychains-and-bag-charms-sunflower-bouquet-charm",
    name: "Sunflower Bouquet Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "BESTSELLER",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.10.13PM.png?v=1793950820",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.10.13PM.png?v=1793950820"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Yellow",
    description: "Add a little handmade character to your everyday essentials with the Sunflower Bouquet Charm. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:43Z",
    publishedAt: "2026-11-06T07:24:19Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626935359",
    shopifyId: "gid://shopify/Product/8473626935359",
    variantId: "gid://shopify/ProductVariant/44296304132159",
    handle: "keychains-and-bag-charms-bunny-with-heart",
    name: "Bunny with Heart",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.09.34PM.png?v=1793950780",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.09.34PM.png?v=1793950780"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A little bunny with a lot of heart. Hang it on your keys or bag as a tiny reminder that someone cares.Crocheted by hand by our grandmother artisans in Surat. Sweet as a small gift or hamper add-on.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:42Z",
    publishedAt: "2026-11-06T07:24:20Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626869823",
    shopifyId: "gid://shopify/Product/8473626869823",
    variantId: "gid://shopify/ProductVariant/44296304001087",
    handle: "keychains-and-bag-charms-red-rose-bouquet-charm",
    name: "Red Rose Bouquet Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.09.04PM.png?v=1793950751",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.09.04PM.png?v=1793950751"
    ],
    colorSwatches: [
      "#641623",
      "#F472B6"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Add a little handmade character to your everyday essentials with the Red Rose Bouquet Charm. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:41Z",
    publishedAt: "2026-11-06T07:24:20Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626804287",
    shopifyId: "gid://shopify/Product/8473626804287",
    variantId: "gid://shopify/ProductVariant/44296303870015",
    handle: "keychains-and-bag-charms-barnaby-bunny",
    name: "Barnaby Bunny",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.08.09PM.png?v=1793950695",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.08.09PM.png?v=1793950695"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Meet Barnaby, the tiniest bunny with the biggest personality. Clip him to your keys, bag or backpack for a little daily smile.Crocheted by hand by our grandmother artisans in Surat. A great small gift or hamper add-on.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:40Z",
    publishedAt: "2026-11-06T07:24:20Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626640447",
    shopifyId: "gid://shopify/Product/8473626640447",
    variantId: "gid://shopify/ProductVariant/44296303673407",
    handle: "keychains-and-bag-charms-kiwi-shell-turtle",
    name: "Kiwi Shell Turtle",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 300,
    originalPrice: 380,
    discount: "21% OFF",
    badge: "SALE",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.07.10PM.png?v=1793950636",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.07.10PM.png?v=1793950636"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "Add a little handmade character to your everyday essentials with the Kiwi Shell Turtle. This crochet keychain makes a playful small gift for a bag, keys or a gifting hamper.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains"
    ],
    createdAt: "2026-10-27T05:15:39Z",
    publishedAt: "2026-11-06T07:24:21Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626411071",
    shopifyId: "gid://shopify/Product/8473626411071",
    variantId: "gid://shopify/ProductVariant/44296303280191",
    handle: "keychains-and-bag-charms-rose-bag-charm",
    name: "Rose Bag Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 320,
    originalPrice: 400,
    discount: "20% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_RNIEMJN3U0_2026-09-29_1_8d62837e-4cef-4de1-8d8e-02124630b470.jpg?v=1793949866",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_RNIEMJN3U0_2026-09-29_1_8d62837e-4cef-4de1-8d8e-02124630b470.jpg?v=1793949866",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_KS49IA7L83_2026-09-29_2_89b7858a-6b80-4e8d-b0b8-fb70c3ba81f1.jpg?v=1793949866",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_Y3M5JI3UQZ_2026-09-29_3_106f21db-b306-4727-ac6b-a5aa155481c5.jpg?v=1793949866",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_RNIEMJN3U0_2026-09-29_1.jpg?v=1793078139",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_KS49IA7L83_2026-09-29_2.jpg?v=1793078140",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/79kF9g-j_Y3M5JI3UQZ_2026-09-29_3.jpg?v=1793078139"
    ],
    colorSwatches: [
      "#F472B6",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Pink",
    description: "A crochet rose bag charm is a small, handcrafted accessory featuring a delicate rose made with crochet techniques. It\u2019s designed to hang from a handbag, backpack, or keyring to add a touch of floral charm and personality. Soft, textured, and often colorful, this cute accent piece brings a handmade, whimsical vibe to everyday bags and makes a lovely gift.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains",
      "subtype-bag-charms"
    ],
    createdAt: "2026-10-27T05:15:36Z",
    publishedAt: "2026-10-27T05:15:37Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626312767",
    shopifyId: "gid://shopify/Product/8473626312767",
    variantId: "gid://shopify/ProductVariant/44296302755903",
    handle: "keychains-and-bag-charms-evil-eye-charm",
    name: "Evil Eye Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 399,
    originalPrice: 489,
    discount: "18% OFF",
    badge: "51% off",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3jsrqA9l_SBAW9Y3CT4_2026-09-29_1_1a7a4027-4793-416d-9174-8159a532d9b8.jpg?v=1793949866",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3jsrqA9l_SBAW9Y3CT4_2026-09-29_1_1a7a4027-4793-416d-9174-8159a532d9b8.jpg?v=1793949866",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_No3t7eoP_1791261139430_sro94vsum5ao4p1_20e79f87-e157-49a7-b59c-a7d8535a78d1.jpg?v=1793949867",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_No3t7eoP_1791261140852_e7pxqvvyh7isfen_e3e2f8dd-b359-4aa8-a620-ff380b48694d.jpg?v=1793949867",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/3jsrqA9l_SBAW9Y3CT4_2026-09-29_1.jpg?v=1793078138",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_No3t7eoP_1791261139430_sro94vsum5ao4p1.jpg?v=1793078139",
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/website_No3t7eoP_1791261140852_e7pxqvvyh7isfen.jpg?v=1793078139"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A crochet evil eye charm is a small, handcrafted decorative piece made with yarn, featuring the iconic evil eye symbol. It\u2019s believed to offer protection against negative energy and bad luck, while also adding a cute, boho touch. Often used as a keychain, bag charm, jewelry accent, or home decor, it combines traditional symbolism with cozy, handmade charm. \u{1F9FF}\u2728",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains",
      "subtype-bag-charms"
    ],
    createdAt: "2026-10-27T05:15:35Z",
    publishedAt: "2026-10-27T05:15:36Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626247231",
    shopifyId: "gid://shopify/Product/8473626247231",
    variantId: "gid://shopify/ProductVariant/44296302657599",
    handle: "keychains-and-bag-charms-bell-bottom-flower-charm",
    name: "Bell Bottom Flower Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 150,
    originalPrice: 190,
    discount: "21% OFF",
    badge: "UNDER \u20B9300",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.04.45PM.png?v=1793950491",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.04.45PM.png?v=1793950491"
    ],
    colorSwatches: [
      "#F7BE44",
      "#FAF2E8"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Multi",
    description: "A flower with a bell-bottom twist, made to dangle from your bag, zip or keys. It's a small detail that gets noticed.Hand-crocheted by our grandmother artisans in Surat.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains",
      "subtype-bag-charms"
    ],
    createdAt: "2026-10-27T05:15:34Z",
    publishedAt: "2026-11-06T07:24:24Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  },
  {
    id: "gid://shopify/Product/8473626017855",
    shopifyId: "gid://shopify/Product/8473626017855",
    variantId: "gid://shopify/ProductVariant/44296302297151",
    handle: "keychains-and-bag-charms-maroon-puffy-flower-charm",
    name: "Maroon Puffy Flower Charm",
    subtitle: "Handmade Crochet Keychains",
    category: "Keychains",
    rawCategory: "Keychains",
    price: 350,
    originalPrice: 440,
    discount: "20% OFF",
    badge: "NEW",
    image: "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.02.20PM.png?v=1793950347",
    images: [
      "https://cdn.shopify.com/s/files/1/0688/9829/1775/files/Screenshot2026-11-06at1.02.20PM.png?v=1793950347"
    ],
    colorSwatches: [
      "#641623",
      "#FFFFFF"
    ],
    inStock: true,
    occasions: [
      "Just Because",
      "Thank You",
      "Birthdays"
    ],
    color: "Maroon",
    description: "Give your everyday bag a handmade finishing touch with the Maroon Puffy Flower Charm. This crochet charm is a cheerful little gift and an easy way to add personality to a favourite accessory.Handmade crochet, made with love by our artisans in Surat. As each piece is crafted by hand, small variations in stitch and shape may occur.",
    tags: [
      "crochet",
      "gift",
      "handmade",
      "knotsnco-collection-keychains",
      "subtype-bag-charms"
    ],
    createdAt: "2026-10-27T05:15:31Z",
    publishedAt: "2026-10-27T05:15:32Z",
    collectionHandles: [
      "keychains-bag-charms"
    ]
  }
];

// src/data/allProductsData.ts
var ALL_PRODUCTS = allProductsData_default;

// src/data/categories.ts
var SHOPIFY_COLLECTION_REGISTRY = [
  {
    key: "flowers",
    slug: "flowers",
    shopifyHandle: "flowers",
    shopifyId: "gid://shopify/Collection/303428501567",
    shopifyTitle: "Flowers",
    displayName: "Flowers",
    fullDisplayName: "Flowers",
    defaultCount: 101
  },
  {
    key: "bouquets",
    slug: "bouquets",
    shopifyHandle: "bouquets",
    shopifyId: "gid://shopify/Collection/304895131711",
    shopifyTitle: "Bouquets",
    displayName: "Bouquets",
    fullDisplayName: "Bouquets",
    defaultCount: 45
  },
  {
    key: "plushies",
    slug: "plushies",
    shopifyHandle: "plushies",
    shopifyId: "gid://shopify/Collection/304894672959",
    shopifyTitle: "Plushies",
    displayName: "Plushies",
    fullDisplayName: "Plushies",
    defaultCount: 15
  },
  {
    key: "bags",
    slug: "bags",
    shopifyHandle: "bags",
    shopifyId: "gid://shopify/Collection/303428567103",
    shopifyTitle: "Bags",
    displayName: "Bags",
    fullDisplayName: "Bags",
    defaultCount: 21
  },
  {
    key: "keychains",
    slug: "keychains",
    shopifyHandle: "keychains-bag-charms",
    shopifyId: "gid://shopify/Collection/303428403263",
    shopifyTitle: "Keychains",
    displayName: "Keychains",
    fullDisplayName: "Keychains & Bag Charms",
    defaultCount: 40
  },
  {
    key: "flower pots",
    slug: "flower-pots",
    shopifyHandle: "flower-pots",
    shopifyId: "gid://shopify/Collection/303428436031",
    shopifyTitle: "Flower Pots",
    displayName: "Flower Pots",
    fullDisplayName: "Flower Pots",
    defaultCount: 9
  },
  {
    key: "home decor",
    slug: "home-decor",
    shopifyHandle: "home-decor",
    shopifyId: "gid://shopify/Collection/303428468799",
    shopifyTitle: "Home Decor",
    displayName: "Home Decor",
    fullDisplayName: "Home Decor",
    defaultCount: 33
  },
  {
    key: "accessories",
    slug: "accessories",
    shopifyHandle: "accessories",
    shopifyId: "gid://shopify/Collection/303428534335",
    shopifyTitle: "Accessories",
    displayName: "Accessories",
    fullDisplayName: "Accessories",
    defaultCount: 28
  }
];
var REGISTRY_BY_KEY = new Map(SHOPIFY_COLLECTION_REGISTRY.map((c) => [c.key, c]));
var REGISTRY_BY_HANDLE = new Map(SHOPIFY_COLLECTION_REGISTRY.map((c) => [c.shopifyHandle, c]));
var BOUQUET_PRODUCT_ID_OVERRIDES = /* @__PURE__ */ new Set([
  "8606379737151",
  // Hello kitty plushie bouquet
  "8606345560127",
  // Stitch Plushie Bouquet | Handmade Crochet Gift Bouquet
  "8606306402367"
  // Snoopy Plushie Bouquet | Handmade Crochet Gift Bouquet
]);
function extractNumericShopifyId(id) {
  if (!id) return "";
  const str = String(id).trim();
  const match = str.match(/(\d+)$/);
  return match ? match[1] : str;
}
function isProductExcludedFromCollection(p, targetCategory) {
  const normTarget = normalizeCategory(targetCategory);
  if (normTarget !== "plushies") return false;
  const numId = extractNumericShopifyId(p.shopifyId || p.id);
  return Boolean(numId && BOUQUET_PRODUCT_ID_OVERRIDES.has(numId));
}
function getShopifyHandleForCategory(categoryOrHandle) {
  const key = normalizeCategory(categoryOrHandle);
  if (!key || key === "all") return "";
  const match = REGISTRY_BY_KEY.get(key);
  if (match) return match.shopifyHandle;
  return String(categoryOrHandle || "").trim().toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function formatCategoryDisplayName(keyOrHandle) {
  const norm = normalizeCategory(keyOrHandle);
  const reg = REGISTRY_BY_KEY.get(norm) || REGISTRY_BY_HANDLE.get(String(keyOrHandle).toLowerCase().trim());
  if (reg) return reg.displayName;
  return norm.split(/\s+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
function normalizeCategory(cat) {
  if (!cat) return "";
  const cleaned = cat.toLowerCase().replace(/&/g, " ").replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned === "bouquet" || cleaned === "bouquets") return "bouquets";
  if (cleaned === "flower" || cleaned === "flowers" || cleaned === "filler" || cleaned === "fillers") return "flowers";
  if (cleaned === "keychain" || cleaned === "keychains" || cleaned === "keychains and bag charms" || cleaned === "keychains bag charms" || cleaned === "bag charm" || cleaned === "bag charms" || cleaned === "charm" || cleaned === "charms") {
    return "keychains";
  }
  if (cleaned === "bag" || cleaned === "bags" || cleaned === "tote" || cleaned === "totes") return "bags";
  if (cleaned === "plushie" || cleaned === "plushies" || cleaned === "characters" || cleaned === "character") return "plushies";
  if (cleaned === "flower pot" || cleaned === "flower pots" || cleaned === "pots" || cleaned === "pot" || cleaned === "vase" || cleaned === "vases") {
    return "flower pots";
  }
  if (cleaned === "home decor" || cleaned === "homedecor" || cleaned === "decor" || cleaned === "standee" || cleaned === "standees" || cleaned === "fridge magnet" || cleaned === "fridge magnets" || cleaned === "magnet") {
    return "home decor";
  }
  if (cleaned === "accessory" || cleaned === "accessories" || cleaned === "hair accessories" || cleaned === "hair accessory" || cleaned === "earring" || cleaned === "earrings" || cleaned === "bandana" || cleaned === "bandanas") {
    return "accessories";
  }
  return cleaned;
}

// server/services/shopifyCollections.ts
var COLLECTION_CACHE_TTL_MS = 10 * 60 * 1e3;
var SAFE_HANDLE_RE = /^[a-z0-9-]+$/i;
var cachedSnapshot = null;
var inFlightAllPromise = null;
var cachedByHandle = /* @__PURE__ */ new Map();
var inFlightByHandle = /* @__PURE__ */ new Map();
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function buildSnapshotFallbackFromCatalog() {
  const byHandle = /* @__PURE__ */ new Map();
  for (const reg of SHOPIFY_COLLECTION_REGISTRY) {
    byHandle.set(reg.shopifyHandle, {
      id: reg.shopifyId,
      handle: reg.shopifyHandle,
      title: reg.shopifyTitle,
      ids: /* @__PURE__ */ new Set()
    });
  }
  for (const prod of ALL_PRODUCTS) {
    const numId = extractNumericShopifyId(prod.shopifyId || prod.id);
    if (!numId) continue;
    const rawHandles = prod.collectionHandles || [];
    for (const h of rawHandles) {
      const clean = h.trim().toLowerCase();
      if (!clean || isProductExcludedFromCollection(prod, clean)) continue;
      if (!byHandle.has(clean)) {
        byHandle.set(clean, {
          id: `gid://shopify/Collection/${clean}`,
          handle: clean,
          title: formatCategoryDisplayName(clean),
          ids: /* @__PURE__ */ new Set()
        });
      }
      byHandle.get(clean).ids.add(numId);
    }
  }
  const summaries = [];
  const collectionsByHandle = {};
  const productCollectionsById = {};
  for (const entry of byHandle.values()) {
    const productIds = Array.from(entry.ids);
    const summary = {
      id: entry.id,
      numericId: extractNumericShopifyId(entry.id) || entry.handle,
      handle: entry.handle,
      title: entry.title,
      productsCount: productIds.length,
      productIds
    };
    summaries.push(summary);
    collectionsByHandle[entry.handle] = summary;
    for (const pid of productIds) {
      if (!productCollectionsById[pid]) productCollectionsById[pid] = [];
      if (!productCollectionsById[pid].includes(entry.handle)) {
        productCollectionsById[pid].push(entry.handle);
      }
    }
  }
  return {
    collections: summaries,
    collectionsByHandle,
    productCollectionsById,
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    source: "snapshot-fallback"
  };
}
function getStoreDomain() {
  return (process.env.SHOPIFY_STORE_DOMAIN || process.env.VITE_SHOPIFY_STORE_DOMAIN || "04wv6h-ut.myshopify.com").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}
async function fetchJsonWithTimeout(url, timeoutMs = 9e3, maxRetries = 2) {
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json"
        },
        signal: controller.signal
      });
      const rawText = await res.text();
      if (res.status === 429 || rawText.includes("local_rate_limited")) {
        lastError = new Error(`Shopify rate limited request for ${url}`);
        if (attempt < maxRetries) {
          await sleep(1100 * (attempt + 1));
          continue;
        }
        throw lastError;
      }
      if (!res.ok) {
        throw new Error(`Shopify collection fetch HTTP ${res.status} for ${url}`);
      }
      return JSON.parse(rawText);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries && (err?.message?.includes("rate") || err?.name === "AbortError")) {
        await sleep(350 * (attempt + 1));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error(`Failed fetching ${url}`);
}
async function fetchCollectionProductIds(storeDomain, handle) {
  if (!SAFE_HANDLE_RE.test(handle)) {
    throw new Error(`Invalid Shopify collection handle: ${handle}`);
  }
  const seenIds = /* @__PURE__ */ new Set();
  const productIds = [];
  const products = [];
  let page = 1;
  while (page <= 10) {
    const url = `https://${storeDomain}/collections/${encodeURIComponent(handle)}/products.json?limit=250&page=${page}&sort_by=created-descending`;
    const payload = await fetchJsonWithTimeout(url);
    const batch = Array.isArray(payload.products) ? payload.products : [];
    for (const item of batch) {
      const numericId = item.id !== void 0 && item.id !== null ? String(item.id) : "";
      if (!numericId || seenIds.has(numericId)) continue;
      seenIds.add(numericId);
      productIds.push(numericId);
      products.push(item);
    }
    if (batch.length < 250) break;
    page++;
  }
  return { productIds, products };
}
async function fetchAllCollectionsFromShopify() {
  const storeDomain = getStoreDomain();
  const rawCollections = [];
  const seenHandles = /* @__PURE__ */ new Set();
  let page = 1;
  while (page <= 5) {
    const payload = await fetchJsonWithTimeout(
      `https://${storeDomain}/collections.json?limit=250&page=${page}`
    );
    const batch = Array.isArray(payload.collections) ? payload.collections : [];
    for (const c of batch) {
      if (!c.handle || !SAFE_HANDLE_RE.test(c.handle) || seenHandles.has(c.handle)) continue;
      seenHandles.add(c.handle);
      rawCollections.push(c);
    }
    if (batch.length < 250) break;
    page++;
  }
  const summaries = [];
  let hadPartialError = false;
  for (let i = 0; i < rawCollections.length; i++) {
    const col = rawCollections[i];
    try {
      const { productIds } = await fetchCollectionProductIds(storeDomain, col.handle);
      const numericId = String(col.id);
      summaries.push({
        id: `gid://shopify/Collection/${numericId}`,
        numericId,
        handle: col.handle,
        title: col.title,
        productsCount: productIds.length,
        updatedAt: col.updated_at,
        productIds
      });
    } catch (err) {
      hadPartialError = true;
      console.warn(`[ShopifyCollections] Skipping ${col.handle} due to temporary error: ${err?.message || err}`);
      const prevSummary = cachedSnapshot?.data?.collectionsByHandle?.[col.handle];
      if (prevSummary) {
        summaries.push(prevSummary);
      }
    }
    if (i + 1 < rawCollections.length) {
      await sleep(650);
    }
  }
  const collectionsByHandle = {};
  const productCollectionsById = {};
  for (const summary of summaries) {
    collectionsByHandle[summary.handle] = summary;
    cachedByHandle.set(summary.handle, {
      data: summary,
      expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS
    });
    for (const pid of summary.productIds) {
      if (!productCollectionsById[pid]) {
        productCollectionsById[pid] = [];
      }
      if (!productCollectionsById[pid].includes(summary.handle)) {
        productCollectionsById[pid].push(summary.handle);
      }
    }
  }
  if (hadPartialError) {
    const fallback = cachedSnapshot?.data || buildSnapshotFallbackFromCatalog();
    for (const fbCol of fallback.collections) {
      if (collectionsByHandle[fbCol.handle]) continue;
      summaries.push(fbCol);
      collectionsByHandle[fbCol.handle] = fbCol;
      for (const pid of fbCol.productIds) {
        if (!productCollectionsById[pid]) productCollectionsById[pid] = [];
        if (!productCollectionsById[pid].includes(fbCol.handle)) {
          productCollectionsById[pid].push(fbCol.handle);
        }
      }
    }
  }
  return {
    snapshot: {
      collections: summaries,
      collectionsByHandle,
      productCollectionsById,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
      source: hadPartialError ? "partial-fallback" : "live-shopify"
    },
    partial: hadPartialError
  };
}
async function getLiveShopifyCollectionMembership(options = {}) {
  const now = Date.now();
  if (!options.forceRefresh && cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }
  if (!inFlightAllPromise) {
    inFlightAllPromise = fetchAllCollectionsFromShopify().then(({ snapshot, partial }) => {
      if (snapshot.collections.length > 0) {
        cachedSnapshot = {
          data: snapshot,
          expiresAt: Date.now() + (partial ? 3e4 : COLLECTION_CACHE_TTL_MS)
        };
      }
      return snapshot;
    }).finally(() => {
      inFlightAllPromise = null;
    });
  }
  try {
    return await inFlightAllPromise;
  } catch (err) {
    if (cachedSnapshot?.data) {
      return cachedSnapshot.data;
    }
    return buildSnapshotFallbackFromCatalog();
  }
}
async function getLiveShopifyCollectionByHandle(handle, options = {}) {
  const cleanHandle = String(handle || "").trim().toLowerCase();
  if (!SAFE_HANDLE_RE.test(cleanHandle)) {
    return null;
  }
  const now = Date.now();
  if (!options.forceRefresh) {
    if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
      const existing = cachedSnapshot.data.collectionsByHandle[cleanHandle];
      if (existing) return existing;
    }
    const perHandle = cachedByHandle.get(cleanHandle);
    if (perHandle && perHandle.expiresAt > now) {
      return perHandle.data;
    }
  }
  const flightKey = `${cleanHandle}`;
  if (!options.forceRefresh && inFlightByHandle.has(flightKey)) {
    return inFlightByHandle.get(flightKey);
  }
  const task = (async () => {
    const storeDomain = getStoreDomain();
    try {
      const { productIds } = await fetchCollectionProductIds(storeDomain, cleanHandle);
      const summary = {
        id: getShopifyHandleForCategory(cleanHandle) === cleanHandle ? SHOPIFY_COLLECTION_REGISTRY.find((r) => r.shopifyHandle === cleanHandle)?.shopifyId || cleanHandle : cleanHandle,
        numericId: cleanHandle,
        handle: cleanHandle,
        title: formatCategoryDisplayName(cleanHandle),
        productsCount: productIds.length,
        productIds
      };
      cachedByHandle.set(cleanHandle, {
        data: summary,
        expiresAt: Date.now() + COLLECTION_CACHE_TTL_MS
      });
      return summary;
    } catch (err) {
      const cached = cachedByHandle.get(cleanHandle) || (cachedSnapshot?.data?.collectionsByHandle?.[cleanHandle] ? { data: cachedSnapshot.data.collectionsByHandle[cleanHandle], expiresAt: 0 } : void 0);
      if (cached) return cached.data;
      const knownKey = normalizeCategory(cleanHandle);
      const fb = buildSnapshotFallbackFromCatalog();
      const fbEntry = fb.collectionsByHandle[cleanHandle] || fb.collections.find((c) => normalizeCategory(c.handle) === knownKey) || null;
      if (fbEntry) {
        return fbEntry;
      }
      console.warn(`[ShopifyCollections] Collection "${cleanHandle}" lookup fallback failed:`, err?.message || err);
      return null;
    }
  })().finally(() => {
    inFlightByHandle.delete(flightKey);
  });
  inFlightByHandle.set(flightKey, task);
  return task;
}

// shared/rewardTiers.ts
var REWARD_TIERS = [
  {
    id: "discount-10",
    threshold: 1499,
    label: "10% Off",
    shortLabel: "10% Off",
    discountPercent: 10,
    discountCode: "KNOTS10",
    stationPercent: 25
  },
  {
    id: "discount-20",
    threshold: 2499,
    label: "20% Off",
    shortLabel: "20% Off",
    discountPercent: 20,
    discountCode: "KNOTS20",
    stationPercent: 75
  }
];
var CRAFT_OFFERS = [
  {
    code: "WELCOME5",
    title: "5% Off First-Order Welcome Gift",
    description: "First-time customers only \u2022 Save 5% on \u20B9299+",
    minSubtotal: 299,
    type: "percent",
    value: 5,
    badgeText: "FIRST ORDER"
  },
  {
    code: "DADILOVE",
    title: "\u20B975 Off Handmade Blessing",
    description: "Flat \u20B975 instant discount on carts \u20B9699+",
    minSubtotal: 699,
    type: "flat",
    value: 75,
    badgeText: "\u20B975 OFF"
  },
  {
    code: "KNOTS10",
    title: "10% Off Milestone Tier",
    description: "Auto-unlocks on handmade bags \u20B91,499+",
    minSubtotal: 1499,
    type: "percent",
    value: 10,
    badgeText: "10% OFF"
  },
  {
    code: "KNOTS20",
    title: "20% Off Collectors Reward",
    description: "Auto-unlocks our highest tier at \u20B92,499+",
    minSubtotal: 2499,
    type: "percent",
    value: 20,
    badgeText: "20% OFF"
  }
];
var SUBSCRIBER_OFFERS = [
  {
    code: "WELCOME10",
    title: "10% Off First-Order Welcome Gift",
    description: "First-time customers only \u2022 Save 10% on your first order",
    minSubtotal: 0,
    type: "percent",
    value: 10,
    badgeText: "10% OFF"
  }
];
function isFirstOrderPromoCode(rawPromoCode) {
  const code = (rawPromoCode || "").trim().toUpperCase();
  return code === "WELCOME5" || code === "WELCOME10";
}
var FREE_SHIPPING_THRESHOLD = 999;
var STANDARD_SHIPPING_FEE = 100;
function calculateShippingCharge(subtotal) {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  if (safeSubtotal <= 0) return 0;
  return safeSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
}
function computeMilestoneProgressPercent(subtotal) {
  if (subtotal <= 0) return 0;
  const [tier1, tier2] = REWARD_TIERS;
  if (subtotal < tier1.threshold) {
    return subtotal / tier1.threshold * tier1.stationPercent;
  }
  if (subtotal < tier2.threshold) {
    return tier1.stationPercent + (subtotal - tier1.threshold) / (tier2.threshold - tier1.threshold) * (tier2.stationPercent - tier1.stationPercent);
  }
  return 100;
}
function calculateCartRewards(rawSubtotal, rawPromoCode, options) {
  const subtotal = Math.max(0, Number.isFinite(rawSubtotal) ? Math.round(rawSubtotal * 100) / 100 : 0);
  const unlockedTiers = REWARD_TIERS.filter((tier) => subtotal >= tier.threshold);
  const highestDiscountTier = [...unlockedTiers].reverse().find((tier) => tier.discountPercent > 0);
  const tierPercent = highestDiscountTier?.discountPercent ?? 0;
  const tierCode = highestDiscountTier?.discountCode ?? null;
  const tierAmount = tierPercent > 0 ? Math.round(subtotal * tierPercent / 100) : 0;
  let discountPercent = tierPercent;
  let discountCode = tierCode;
  let discountSource = tierAmount > 0 ? "tier" : null;
  let discountAmount = tierAmount;
  let promoFeedback = null;
  const normalizedPromo = rawPromoCode?.trim().toUpperCase();
  if (normalizedPromo) {
    const offer = CRAFT_OFFERS.find((o) => o.code === normalizedPromo) ?? SUBSCRIBER_OFFERS.find((o) => o.code === normalizedPromo);
    if (!offer) {
      promoFeedback = {
        code: normalizedPromo,
        status: "invalid",
        message: `"${normalizedPromo}" isn't a valid craft offer code.`
      };
    } else if (isFirstOrderPromoCode(offer.code) && options?.isReturningCustomer) {
      promoFeedback = {
        code: offer.code,
        status: "first_time_only",
        message: `${offer.code} is valid for first-time customers only. Try DADILOVE or shop \u20B91,499+ for 10% Off!`
      };
    } else if (subtotal < offer.minSubtotal) {
      const gap = Math.ceil(offer.minSubtotal - subtotal);
      promoFeedback = {
        code: offer.code,
        status: "min_not_met",
        message: `Add \u20B9${gap.toLocaleString("en-IN")} more to activate ${offer.code}.`
      };
    } else {
      const couponSavings = offer.type === "percent" ? Math.round(subtotal * offer.value / 100) : offer.type === "flat" ? Math.min(offer.value, Math.max(0, subtotal - 1)) : 0;
      if (couponSavings > tierAmount) {
        discountAmount = couponSavings;
        discountCode = offer.code;
        discountPercent = offer.type === "percent" ? offer.value : subtotal > 0 ? Math.round(couponSavings / subtotal * 100) : 0;
        discountSource = "coupon";
        promoFeedback = {
          code: offer.code,
          status: "applied",
          message: `${offer.code} applied \u2014 saving \u20B9${couponSavings.toLocaleString("en-IN")}!`
        };
      } else {
        promoFeedback = {
          code: offer.code,
          status: "superseded_by_tier",
          message: `${tierCode} already gives you a bigger reward (\u20B9${tierAmount.toLocaleString("en-IN")} off)!`
        };
      }
    }
  }
  const finalTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const nextTier = REWARD_TIERS.find((tier) => subtotal < tier.threshold) || null;
  const amountToNextTier = nextTier ? Math.max(0, Math.ceil(nextTier.threshold - subtotal)) : 0;
  const shippingCharge = calculateShippingCharge(subtotal);
  const freeShippingUnlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
  const amountToFreeShipping = freeShippingUnlocked ? 0 : Math.max(0, Math.ceil(FREE_SHIPPING_THRESHOLD - subtotal));
  return {
    subtotal,
    freeShippingUnlocked,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    shippingCharge,
    amountToFreeShipping,
    discountPercent,
    discountCode,
    discountSource,
    discountAmount,
    finalTotal,
    nextTier,
    amountToNextTier,
    progressPercent: Math.round(computeMilestoneProgressPercent(subtotal) * 10) / 10,
    unlockedTierIds: unlockedTiers.map((t) => t.id),
    promoFeedback
  };
}

// server/routes/knottyDash.ts
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";

// src/components/knotty-dash/game/rules.ts
var SCORE_VALUES = {
  distancePerMeter: 1,
  flower: 10,
  heart: 20,
  yarn: 5,
  miniBouquet: 50,
  pinkBouquet: 65,
  mixedBouquet: 75,
  goldenBouquet: 100,
  signatureBouquet: 100,
  goldenFlower: 150,
  nearMiss: 25
};
var DAY_PHASE_DISTANCE = 200;
var NIGHT_PHASE_DISTANCE = 130;
var DAY_NIGHT_CYCLE_DISTANCE = DAY_PHASE_DISTANCE + NIGHT_PHASE_DISTANCE;

// src/components/knotty-dash/game/scoreValidation.ts
var MAX_NICKNAME_LEN = 18;
var PLAYER_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;
function sanitizeNickname(raw) {
  if (typeof raw !== "string") return "Crochet Runner";
  const cleaned = raw.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001F\u007F<>'"`&;\\]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NICKNAME_LEN);
  return cleaned.length >= 2 ? cleaned : "Crochet Runner";
}
function isNonNegativeInt(val, max) {
  return typeof val === "number" && Number.isFinite(val) && val >= 0 && val <= max;
}
function validateScoreSubmission(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid payload." };
  }
  const raw = body;
  const playerId = typeof raw.playerId === "string" ? raw.playerId.trim() : "";
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return { ok: false, error: "Invalid anonymous player identifier." };
  }
  const durationSec = Number(raw.durationSec);
  const distance = Math.round(Number(raw.distance));
  const score = Math.round(Number(raw.score));
  const flowers = Math.round(Number(raw.flowers ?? 0));
  const bouquets = Math.round(Number(raw.bouquets ?? 0));
  const rareBouquets = Math.round(Number(raw.rareBouquets ?? 0));
  const goldenFlowers = Math.round(Number(raw.goldenFlowers ?? 0));
  const hearts = Math.round(Number(raw.hearts ?? 0));
  const yarn = Math.round(Number(raw.yarn ?? 0));
  const nearMisses = Math.round(Number(raw.nearMisses ?? 0));
  if (!Number.isFinite(durationSec) || durationSec < 1 || durationSec > 7200) {
    return { ok: false, error: "Run duration out of bounds." };
  }
  if (!isNonNegativeInt(distance, 25e4) || !isNonNegativeInt(score, 2e6)) {
    return { ok: false, error: "Score or distance out of bounds." };
  }
  if (!isNonNegativeInt(flowers, 2e4) || !isNonNegativeInt(bouquets, 4e3) || !isNonNegativeInt(rareBouquets, bouquets) || !isNonNegativeInt(goldenFlowers, 500) || !isNonNegativeInt(hearts, 4e3) || !isNonNegativeInt(yarn, 1e4) || !isNonNegativeInt(nearMisses, 4e3)) {
    return { ok: false, error: "Collectible counts out of bounds." };
  }
  const maxAllowedDistance = Math.ceil(durationSec * 45 + 35);
  if (distance > maxAllowedDistance) {
    return { ok: false, error: "Distance exceeds physically achievable speed." };
  }
  const totalPickups = flowers + bouquets + goldenFlowers + hearts + yarn;
  if (totalPickups > Math.ceil(durationSec * 6.5 + 15)) {
    return { ok: false, error: "Collectible rate exceeds gameplay limits." };
  }
  const standardBouquets = Math.max(0, bouquets - rareBouquets);
  const maxTheoreticalScore = distance * SCORE_VALUES.distancePerMeter + flowers * SCORE_VALUES.flower * 2 + standardBouquets * SCORE_VALUES.mixedBouquet * 2 + rareBouquets * SCORE_VALUES.signatureBouquet * 2 + goldenFlowers * SCORE_VALUES.goldenFlower * 2 + hearts * SCORE_VALUES.heart + yarn * SCORE_VALUES.yarn + nearMisses * SCORE_VALUES.nearMiss + 40;
  if (score > maxTheoreticalScore) {
    return { ok: false, error: "Submitted score exceeds validated gameplay total." };
  }
  if (score < Math.floor(distance * 0.9)) {
    return { ok: false, error: "Score inconsistent with distance." };
  }
  return {
    ok: true,
    sanitized: {
      playerId,
      nickname: sanitizeNickname(raw.nickname),
      score,
      distance,
      flowers,
      bouquets,
      rareBouquets,
      goldenFlowers,
      hearts,
      yarn,
      nearMisses,
      durationSec: Number(durationSec.toFixed(1))
    }
  };
}
var SlidingWindowRateLimiter = class {
  constructor(maxRequests = 15, windowMs = 5 * 60 * 1e3, minIntervalMs = 2500) {
    this.hits = /* @__PURE__ */ new Map();
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.minIntervalMs = minIntervalMs;
  }
  check(key, now = Date.now()) {
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => now - ts < this.windowMs);
    if (recent.length > 0) {
      const sinceLast = now - recent[recent.length - 1];
      if (sinceLast < this.minIntervalMs) {
        return {
          allowed: false,
          retryAfterSec: Math.ceil((this.minIntervalMs - sinceLast) / 1e3)
        };
      }
    }
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((this.windowMs - (now - oldest)) / 1e3))
      };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true };
  }
};

// server/routes/knottyDash.ts
var ROOT_DIR = path2.resolve(process.cwd());
var DATA_DIR2 = path2.resolve(ROOT_DIR, "server", "data");
var LOCAL_LB_FILE = path2.resolve(DATA_DIR2, "knotty-dash-leaderboard.json");
var UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL ?? "").trim().replace(/\/+$/, "");
var UPSTASH_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN ?? "").trim();
var HAS_UPSTASH = Boolean(UPSTASH_URL && UPSTASH_TOKEN);
var REDIS_PREFIX = "knotty_dash:v1";
var ipLimiter = new SlidingWindowRateLimiter(20, 5 * 60 * 1e3, 2e3);
var playerLimiter = new SlidingWindowRateLimiter(15, 5 * 60 * 1e3, 2500);
function getIsoWeekKey(date = /* @__PURE__ */ new Date()) {
  const tmp = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((tmp.getTime() - yearStart.getTime()) / 864e5 + 1) / 7
  );
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function getDayKey(date = /* @__PURE__ */ new Date()) {
  return date.toISOString().slice(0, 10);
}
function buildSeedEntries() {
  const now = Date.now();
  const seeds = [
    { name: "Riya Stitches", score: 4820, dist: 1480, flowers: 112, bouquets: 14, hoursAgo: 2 },
    { name: "Aarav Loops", score: 3960, dist: 1210, flowers: 94, bouquets: 11, hoursAgo: 4 },
    { name: "Meera Blooms", score: 3410, dist: 1090, flowers: 81, bouquets: 9, hoursAgo: 6 },
    { name: "Zoya Yarn", score: 2890, dist: 920, flowers: 72, bouquets: 7, hoursAgo: 9 },
    { name: "Kabir Knit", score: 2450, dist: 790, flowers: 61, bouquets: 6, hoursAgo: 12 },
    { name: "Ananya Rose", score: 1980, dist: 650, flowers: 50, bouquets: 4, hoursAgo: 28 },
    { name: "Dev Daisy", score: 1640, dist: 540, flowers: 42, bouquets: 4, hoursAgo: 48 },
    { name: "Tara Tulip", score: 1320, dist: 460, flowers: 33, bouquets: 3, hoursAgo: 72 },
    { name: "Nikhil Craft", score: 980, dist: 340, flowers: 24, bouquets: 2, hoursAgo: 120 },
    { name: "Sana Pastel", score: 720, dist: 260, flowers: 19, bouquets: 1, hoursAgo: 210 }
  ];
  return seeds.map((s, idx) => ({
    id: `seed_${idx + 1}`,
    playerId: `seed_player_${idx + 1}`,
    nickname: s.name,
    score: s.score,
    distance: s.dist,
    flowers: s.flowers,
    bouquets: s.bouquets,
    createdAt: new Date(now - s.hoursAgo * 3600 * 1e3).toISOString()
  }));
}
var memoryEntries = loadLocalEntries();
function loadLocalEntries() {
  if (!LOCAL_LB_FILE.startsWith(DATA_DIR2 + path2.sep)) {
    return buildSeedEntries();
  }
  try {
    if (fs2.existsSync(LOCAL_LB_FILE)) {
      const raw = fs2.readFileSync(LOCAL_LB_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
  }
  return buildSeedEntries();
}
function saveLocalEntries(entries) {
  if (!LOCAL_LB_FILE.startsWith(DATA_DIR2 + path2.sep)) return;
  try {
    fs2.mkdirSync(DATA_DIR2, { recursive: true });
    fs2.writeFileSync(
      LOCAL_LB_FILE,
      JSON.stringify(entries.slice(0, 300), null, 2),
      "utf8"
    );
  } catch {
  }
}
async function upstashCommand(args) {
  const res = await fetch(UPSTASH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) {
    throw new Error(`Upstash responded with ${res.status}`);
  }
  const data = await res.json();
  return data.result;
}
function getRedisKeyForPeriod(period) {
  if (period === "daily") return `${REDIS_PREFIX}:lb:daily:${getDayKey()}`;
  if (period === "weekly") return `${REDIS_PREFIX}:lb:weekly:${getIsoWeekKey()}`;
  return `${REDIS_PREFIX}:lb:alltime`;
}
async function fetchLeaderboard(period) {
  if (HAS_UPSTASH) {
    try {
      const key = getRedisKeyForPeriod(period);
      const rawList = await upstashCommand([
        "ZREVRANGE",
        key,
        0,
        9
      ]);
      if (Array.isArray(rawList) && rawList.length > 0) {
        const parsed = [];
        for (const item of rawList) {
          try {
            const entry = JSON.parse(item);
            if (entry && typeof entry.score === "number") parsed.push(entry);
          } catch {
          }
        }
        return { entries: parsed.slice(0, 10), storageMode: "upstash-redis" };
      }
      return { entries: [], storageMode: "upstash-redis" };
    } catch {
    }
  }
  const now = /* @__PURE__ */ new Date();
  const today = getDayKey(now);
  const week = getIsoWeekKey(now);
  const filtered = memoryEntries.filter((entry) => {
    const entryDate = new Date(entry.createdAt);
    if (Number.isNaN(entryDate.getTime())) return period === "alltime";
    if (period === "daily") return getDayKey(entryDate) === today;
    if (period === "weekly") return getIsoWeekKey(entryDate) === week;
    return true;
  });
  const bestByPlayer = /* @__PURE__ */ new Map();
  for (const entry of filtered) {
    const existing = bestByPlayer.get(entry.playerId);
    if (!existing || entry.score > existing.score) {
      bestByPlayer.set(entry.playerId, entry);
    }
  }
  const sorted = Array.from(bestByPlayer.values()).sort((a, b) => b.score - a.score || b.distance - a.distance).slice(0, 10);
  return { entries: sorted, storageMode: "local-server" };
}
async function persistEntry(entry) {
  memoryEntries.push(entry);
  memoryEntries.sort((a, b) => b.score - a.score);
  if (memoryEntries.length > 300) {
    memoryEntries = memoryEntries.slice(0, 300);
  }
  saveLocalEntries(memoryEntries);
  if (HAS_UPSTASH) {
    try {
      const serialized = JSON.stringify(entry);
      const dailyKey = getRedisKeyForPeriod("daily");
      const weeklyKey = getRedisKeyForPeriod("weekly");
      const alltimeKey = getRedisKeyForPeriod("alltime");
      await Promise.all([
        upstashCommand(["ZADD", dailyKey, entry.score, serialized]),
        upstashCommand(["EXPIRE", dailyKey, 60 * 60 * 48]),
        upstashCommand(["ZADD", weeklyKey, entry.score, serialized]),
        upstashCommand(["EXPIRE", weeklyKey, 60 * 60 * 24 * 14]),
        upstashCommand(["ZADD", alltimeKey, entry.score, serialized])
      ]);
      return "upstash-redis";
    } catch {
      return "local-server";
    }
  }
  return "local-server";
}
function registerKnottyDashRoutes(apiRouter2) {
  apiRouter2.get("/game/leaderboard", async (req, res) => {
    const rawPeriod = String(req.query.period ?? "alltime").toLowerCase();
    const period = rawPeriod === "daily" || rawPeriod === "weekly" ? rawPeriod : "alltime";
    const { entries, storageMode } = await fetchLeaderboard(period);
    res.json({
      period,
      storageMode,
      entries: entries.map((e) => ({
        id: e.id,
        playerId: e.playerId,
        nickname: e.nickname,
        score: e.score,
        distance: e.distance,
        flowers: e.flowers,
        bouquets: e.bouquets,
        createdAt: e.createdAt
      }))
    });
  });
  apiRouter2.post("/game/scores", async (req, res) => {
    const clientIp = String(
      req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "local"
    ).split(",")[0].trim();
    const ipCheck = ipLimiter.check(clientIp);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Too many submissions. Please wait ${ipCheck.retryAfterSec ?? 5}s.`
      });
      return;
    }
    const validation = validateScoreSubmission(req.body);
    if (!validation.ok || !validation.sanitized) {
      res.status(400).json({ error: validation.error ?? "Score validation failed." });
      return;
    }
    const playerCheck = playerLimiter.check(validation.sanitized.playerId);
    if (!playerCheck.allowed) {
      res.status(429).json({
        error: `Please wait ${playerCheck.retryAfterSec ?? 3}s before posting another score.`
      });
      return;
    }
    const entry = {
      id: `kd_${crypto2.randomBytes(6).toString("hex")}`,
      playerId: validation.sanitized.playerId,
      nickname: validation.sanitized.nickname,
      score: validation.sanitized.score,
      distance: validation.sanitized.distance,
      flowers: validation.sanitized.flowers,
      bouquets: validation.sanitized.bouquets,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const storageMode = await persistEntry(entry);
    const { entries } = await fetchLeaderboard("alltime");
    const rankIndex = entries.findIndex((item) => item.id === entry.id);
    res.status(201).json({
      ok: true,
      storageMode,
      entry,
      rank: rankIndex >= 0 ? rankIndex + 1 : null
    });
  });
}

// server/app.ts
var app = express();
var apiRouter = express.Router();
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Razorpay-Signature, x-razorpay-event-id"
  );
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
    return;
  }
  next();
});
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ extended: true }));
apiRouter.get("/health", async (_req, res) => {
  const redisHealth = await db.checkHealth();
  const redisConfigured = db.isConfigured();
  res.json({
    status: "ok",
    store: "Knotsnco Headless Storefront",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-server",
    redis: {
      status: redisHealth.ok ? "connected" : redisConfigured ? "error" : "unconfigured",
      provider: "Upstash Redis",
      region: "ap-south-1 (Mumbai)",
      latencyMs: redisHealth.latencyMs,
      error: redisHealth.error
    }
  });
});
async function checkIsReturningCustomer(email, phone) {
  if (await db.hasCustomerOrderedBefore(email, phone)) {
    return true;
  }
  return shopifyCustomerHasPriorOrders(email, phone);
}
apiRouter.post("/checkout/validate-promo", async (req, res) => {
  try {
    const { promoCode, email, phone, subtotal = 0 } = req.body || {};
    const normalizedCode = String(promoCode || "").trim().toUpperCase();
    const firstOrderCode = isFirstOrderPromoCode(normalizedCode);
    const isReturning = firstOrderCode ? await checkIsReturningCustomer(email, phone) : false;
    const summary = calculateCartRewards(Number(subtotal) || 0, normalizedCode, {
      isReturningCustomer: isReturning
    });
    const eligible = !firstOrderCode || !isReturning;
    res.json({
      eligible,
      isReturningCustomer: isReturning,
      summary,
      reason: !eligible ? summary.promoFeedback?.message : void 0
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to validate promo code" });
  }
});
apiRouter.post("/newsletter/subscribe", async (req, res) => {
  try {
    const rawEmail = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }
    const result = await db.saveNewsletterSubscriber(rawEmail, "first-order-10-popup");
    res.json({
      ok: true,
      email: result.email,
      alreadySubscribed: result.alreadySubscribed,
      promoCode: "WELCOME10",
      discountPercent: 10
    });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Failed to save signup email" });
  }
});
apiRouter.get("/shopify/collections", async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";
    const snapshot = await getLiveShopifyCollectionMembership({ forceRefresh });
    res.setHeader(
      "Cache-Control",
      forceRefresh || snapshot.source !== "live-shopify" ? "no-store" : "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    );
    res.json(snapshot);
  } catch (err) {
    res.status(502).json({
      error: err?.message || "Failed to load Shopify collections"
    });
  }
});
apiRouter.get("/shopify/collections/:handle", async (req, res) => {
  try {
    const handle = String(req.params.handle || "").trim().toLowerCase();
    if (!/^[a-z0-9-]+$/i.test(handle)) {
      res.status(400).json({ error: "Invalid collection handle" });
      return;
    }
    const forceRefresh = req.query.refresh === "1" || req.query.refresh === "true";
    const collection = await getLiveShopifyCollectionByHandle(handle, { forceRefresh });
    if (!collection) {
      res.status(404).json({ error: `Collection "${handle}" not found` });
      return;
    }
    res.setHeader(
      "Cache-Control",
      forceRefresh ? "no-store" : "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
    );
    res.json(collection);
  } catch (err) {
    res.status(502).json({
      error: err?.message || "Failed to load Shopify collection"
    });
  }
});
apiRouter.post("/checkout/create-order", async (req, res) => {
  try {
    const { items, customer, shippingAddress, billingAddress, mode = "standard", promoCode } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: "Order must contain at least one item." });
      return;
    }
    if (!customer || !customer.email || !customer.name || !customer.phone) {
      res.status(400).json({ error: "Customer name, email, and phone are required." });
      return;
    }
    if (!shippingAddress || !shippingAddress.address1 || !shippingAddress.city || !shippingAddress.zip) {
      res.status(400).json({ error: "Complete shipping address (address1, city, zip) is required." });
      return;
    }
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderReference = `KNOTS-${Date.now()}-${randomSuffix}`;
    let subtotal = 0;
    const sanitizedItems = await Promise.all(
      items.map(async (it) => {
        let unitPrice = Math.max(0, Number(it.unitPrice ?? it.price ?? 0));
        const quantity = Math.max(1, Math.floor(Number(it.quantity || 1)));
        const variantId = String(it.variantId || "");
        if ((!Number.isFinite(unitPrice) || unitPrice <= 0) && variantId.startsWith("gid://shopify/ProductVariant/")) {
          try {
            const storeDomain = process.env.SHOPIFY_STORE_DOMAIN || process.env.VITE_SHOPIFY_STORE_DOMAIN || "04wv6h-ut.myshopify.com";
            const sfToken = process.env.VITE_SHOPIFY_STOREFRONT_TOKEN || "0c626353bdea1d2a4c8f32890eb14565";
            const sfVersion = process.env.VITE_SHOPIFY_API_VERSION || "2026-10";
            const sfRes = await fetch(`https://${storeDomain}/api/${sfVersion}/graphql.json`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Shopify-Storefront-Access-Token": sfToken
              },
              body: JSON.stringify({
                query: `query($id: ID!) @inContext(country: IN) { node(id: $id) { ... on ProductVariant { price { amount } } } }`,
                variables: { id: variantId }
              })
            });
            const sfJson = await sfRes.json();
            const resolved = parseFloat(sfJson?.data?.node?.price?.amount || "0");
            if (Number.isFinite(resolved) && resolved > 0) {
              unitPrice = resolved;
            }
          } catch {
          }
        }
        const lineTotal = unitPrice * quantity;
        subtotal += lineTotal;
        return {
          productId: String(it.productId || ""),
          variantId,
          title: String(it.title || "Handcrafted Crochet Item"),
          subtitle: it.subtitle ? String(it.subtitle) : void 0,
          image: String(it.image || ""),
          unitPrice,
          quantity,
          lineTotal
        };
      })
    );
    if (subtotal <= 0 || sanitizedItems.some((it) => !Number.isFinite(it.unitPrice) || it.unitPrice <= 0)) {
      res.status(400).json({
        error: "Unable to verify pricing for one or more items in your cart. Please remove \u20B90 items and re-add them before paying."
      });
      return;
    }
    const normalizedPromo = promoCode ? String(promoCode).trim().toUpperCase() : void 0;
    const isFirstOrderCode = isFirstOrderPromoCode(normalizedPromo);
    const isReturning = isFirstOrderCode ? await checkIsReturningCustomer(customer.email, customer.phone) : false;
    if (isFirstOrderCode && isReturning) {
      res.status(400).json({
        error: `${normalizedPromo} is only valid for first-time customers. Please remove ${normalizedPromo} or try DADILOVE.`
      });
      return;
    }
    const rewards = calculateCartRewards(subtotal, normalizedPromo, {
      isReturningCustomer: isReturning
    });
    const shippingCharge = rewards.shippingCharge;
    const discount = rewards.discountAmount;
    const taxes = 0;
    const finalAmount = Math.max(1, Math.round((rewards.finalTotal + shippingCharge) * 100) / 100);
    const amountInPaise = Math.round(finalAmount * 100);
    const fullShippingAddress = {
      address1: shippingAddress.address1,
      address2: shippingAddress.address2 || "",
      city: shippingAddress.city,
      province: shippingAddress.province || shippingAddress.state || "",
      state: shippingAddress.state || shippingAddress.province || "",
      zip: shippingAddress.zip,
      country: shippingAddress.country || "India",
      countryCode: shippingAddress.countryCode || "IN",
      firstName: shippingAddress.firstName || customer.name.split(" ")[0] || "Customer",
      lastName: shippingAddress.lastName || customer.name.split(" ").slice(1).join(" ") || "",
      phone: customer.phone
    };
    const fullBillingAddress = billingAddress ? {
      address1: billingAddress.address1 || fullShippingAddress.address1,
      address2: billingAddress.address2 || fullShippingAddress.address2,
      city: billingAddress.city || fullShippingAddress.city,
      province: billingAddress.province || fullShippingAddress.province,
      state: billingAddress.state || fullShippingAddress.state,
      zip: billingAddress.zip || fullShippingAddress.zip,
      country: billingAddress.country || "India",
      countryCode: billingAddress.countryCode || "IN",
      firstName: billingAddress.firstName || fullShippingAddress.firstName,
      lastName: billingAddress.lastName || fullShippingAddress.lastName,
      phone: billingAddress.phone || fullShippingAddress.phone
    } : { ...fullShippingAddress };
    const pendingOrder = {
      orderReference,
      status: "PENDING_PAYMENT",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      items: sanitizedItems,
      pricing: {
        subtotal,
        discount,
        discountPercent: rewards.discountPercent,
        discountCode: rewards.discountCode,
        shippingCharge,
        taxes,
        finalAmount,
        amountInPaise,
        currency: "INR"
      },
      customer: {
        name: customer.name.trim(),
        email: customer.email.trim().toLowerCase(),
        phone: customer.phone.trim()
      },
      shippingAddress: fullShippingAddress,
      billingAddress: fullBillingAddress,
      razorpay: {}
    };
    const rzpOrder = await createRazorpayOrder({
      orderReference,
      amountInPaise,
      customer: pendingOrder.customer,
      notes: {
        orderReference,
        customerName: pendingOrder.customer.name
      }
    });
    pendingOrder.razorpay = {
      orderId: rzpOrder.id
    };
    if (mode === "payment_link") {
      const frontendBaseUrl = process.env.FRONTEND_URL || process.env.VITE_FRONTEND_URL || `${req.protocol}://${req.get("host")}`;
      const callbackUrl = `${frontendBaseUrl}/api/checkout/callback`;
      const pLink = await createRazorpayPaymentLink({
        orderReference,
        amountInPaise,
        callbackUrl,
        customer: pendingOrder.customer,
        description: `Knotsnco Handmade Order ${orderReference}`
      });
      pendingOrder.razorpay.paymentLinkId = pLink.id;
      pendingOrder.razorpay.paymentLinkUrl = pLink.short_url;
    }
    await db.saveOrder(pendingOrder);
    const { keyId } = getRazorpayConfig();
    res.json({
      success: true,
      orderReference: pendingOrder.orderReference,
      razorpayOrderId: pendingOrder.razorpay.orderId,
      paymentLinkId: pendingOrder.razorpay.paymentLinkId,
      paymentLinkUrl: pendingOrder.razorpay.paymentLinkUrl,
      subtotal: pendingOrder.pricing.subtotal,
      discount: pendingOrder.pricing.discount,
      discountPercent: pendingOrder.pricing.discountPercent,
      discountCode: pendingOrder.pricing.discountCode,
      shippingCharge: pendingOrder.pricing.shippingCharge,
      amount: pendingOrder.pricing.finalAmount,
      amountInPaise: pendingOrder.pricing.amountInPaise,
      currency: "INR",
      keyId,
      customer: pendingOrder.customer
    });
  } catch (error) {
    console.error("[CreateOrder] Error creating pending order:", error);
    res.status(500).json({
      error: "Failed to initialize order checkout session",
      details: error.message
    });
  }
});
apiRouter.post("/checkout/verify-payment", async (req, res) => {
  try {
    const { orderReference, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!orderReference || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ error: "Missing required Razorpay payment verification parameters." });
      return;
    }
    const order = await db.getOrderByReference(orderReference);
    if (!order) {
      res.status(404).json({ error: `Order with reference ${orderReference} not found.` });
      return;
    }
    if (order.status === "PAID" && order.shopify?.orderNumber) {
      res.json({
        success: true,
        orderReference: order.orderReference,
        shopifyOrderNumber: order.shopify.orderNumber,
        shopifyOrderId: order.shopify.orderId,
        message: "Order is already paid and confirmed in Shopify."
      });
      return;
    }
    const lockAcquired = await db.acquireVerificationLock(orderReference);
    if (!lockAcquired) {
      await new Promise((r) => setTimeout(r, 1500));
      const refreshedOrder = await db.getOrderByReference(orderReference);
      if (refreshedOrder?.status === "PAID" && refreshedOrder.shopify?.orderNumber) {
        res.json({
          success: true,
          orderReference: refreshedOrder.orderReference,
          shopifyOrderNumber: refreshedOrder.shopify.orderNumber,
          shopifyOrderId: refreshedOrder.shopify.orderId,
          message: "Order was verified concurrently and confirmed in Shopify."
        });
        return;
      }
    }
    try {
      const isSignatureValid = verifyStandardCheckoutSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature
      });
      if (!isSignatureValid) {
        console.error(`[VerifyPayment] Invalid signature for order ${orderReference}.`);
        res.status(400).json({ error: "Payment verification failed: Invalid cryptographic signature." });
        return;
      }
      const payment = await fetchRazorpayPayment(razorpay_payment_id);
      if (payment.status !== "captured" && payment.status !== "authorized") {
        console.warn(`[VerifyPayment] Payment ${razorpay_payment_id} status is ${payment.status}, expected captured.`);
        res.status(400).json({ error: `Payment is not captured. Current status: ${payment.status}` });
        return;
      }
      order.status = "PAYMENT_CAPTURED_SHOPIFY_PENDING";
      order.razorpay = {
        ...order.razorpay || {},
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        method: payment.method || "online",
        paidAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await db.saveOrder(order);
      try {
        const shopifyOrder = await createShopifyAdminOrder(order, razorpay_payment_id);
        order.status = "PAID";
        order.shopify = {
          orderId: shopifyOrder.orderId,
          orderNumber: shopifyOrder.orderNumber,
          createdAt: shopifyOrder.createdAt
        };
        await db.saveOrder(order);
        res.json({
          success: true,
          orderReference: order.orderReference,
          shopifyOrderNumber: shopifyOrder.orderNumber,
          shopifyOrderId: shopifyOrder.orderId
        });
      } catch (shopifyError) {
        console.error(`[VerifyPayment] Payment verified, but Shopify order creation failed for ${orderReference}:`, shopifyError);
        order.shopify = {
          error: shopifyError.message
        };
        await db.saveOrder(order);
        res.json({
          success: true,
          orderReference: order.orderReference,
          pendingSync: true,
          message: "Payment received. Your order is finalizing in Shopify."
        });
      }
    } finally {
      await db.releaseVerificationLock(orderReference);
    }
  } catch (error) {
    console.error("[VerifyPayment] Error during payment verification:", error);
    res.status(500).json({ error: "Internal error verifying payment", details: error.message });
  }
});
apiRouter.get("/checkout/callback", async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_payment_link_id,
      razorpay_payment_link_reference_id,
      razorpay_payment_link_status,
      razorpay_signature
    } = req.query;
    const paymentId = String(razorpay_payment_id || "");
    const linkId = String(razorpay_payment_link_id || "");
    const referenceId = String(razorpay_payment_link_reference_id || "");
    const status = String(razorpay_payment_link_status || "");
    const signature = String(razorpay_signature || "");
    const order = referenceId ? await db.getOrderByReference(referenceId) : linkId ? await db.getOrderByPaymentLinkId(linkId) : void 0;
    const frontendBaseUrl = process.env.FRONTEND_URL || process.env.VITE_FRONTEND_URL || `${req.protocol}://${req.get("host")}`;
    if (!order) {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?error=order_not_found`);
      return;
    }
    if (status !== "paid") {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&status=${status}`);
      return;
    }
    const isSignatureValid = verifyPaymentLinkSignature({
      paymentLinkId: linkId,
      paymentLinkReferenceId: referenceId,
      paymentLinkStatus: status,
      paymentId,
      signature
    });
    if (!isSignatureValid) {
      res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&error=invalid_signature`);
      return;
    }
    if (order.status !== "PAID" || !order.shopify?.orderNumber) {
      order.status = "PAYMENT_CAPTURED_SHOPIFY_PENDING";
      order.razorpay = {
        ...order.razorpay || {},
        paymentLinkId: linkId,
        paymentId,
        signature,
        paidAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await db.saveOrder(order);
      try {
        const shopifyOrder = await createShopifyAdminOrder(order, paymentId);
        order.status = "PAID";
        order.shopify = {
          orderId: shopifyOrder.orderId,
          orderNumber: shopifyOrder.orderNumber,
          createdAt: shopifyOrder.createdAt
        };
        await db.saveOrder(order);
      } catch (err) {
        console.error(`[Callback] Shopify order creation error: ${err.message}`);
        order.shopify = { error: err.message };
        await db.saveOrder(order);
      }
    }
    res.redirect(`${frontendBaseUrl}/#order-confirmation?orderRef=${order.orderReference}&status=success`);
  } catch (error) {
    console.error("[Callback] Error handling Razorpay callback:", error);
    res.redirect(`/#order-confirmation?error=internal_error`);
  }
});
apiRouter.post("/webhooks/razorpay", async (req, res) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const eventId = req.headers["x-razorpay-event-id"];
    if (!signature) {
      console.warn("[Webhook] Missing X-Razorpay-Signature header.");
      res.status(400).json({ error: "Missing X-Razorpay-Signature header." });
      return;
    }
    const rawBody = req.rawBody || (Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === "string" ? req.body : JSON.stringify(req.body)));
    if (!rawBody || rawBody.length === 0) {
      console.error("[Webhook] Raw request body not available for signature verification.");
      res.status(500).json({ error: "Server misconfiguration: Raw body required." });
      return;
    }
    const isWebhookValid = verifyWebhookSignature(rawBody, signature);
    if (!isWebhookValid) {
      console.error("[Webhook] Invalid X-Razorpay-Signature.");
      res.status(400).json({ error: "Invalid webhook signature." });
      return;
    }
    if (eventId) {
      const isNew = await db.recordWebhookEvent({
        eventId,
        eventType: typeof req.body?.event === "string" ? req.body.event : "unknown",
        processedAt: (/* @__PURE__ */ new Date()).toISOString(),
        status: "PROCESSING"
      });
      if (!isNew) {
        console.log(`[Webhook] Duplicate event ${eventId} received. Skipping.`);
        res.status(200).json({ status: "duplicate_ignored", eventId });
        return;
      }
    }
    const event = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const eventType = event.event;
    console.log(`[Webhook] Processing Razorpay event: ${eventType} (ID: ${eventId || "unknown"})`);
    let orderReference;
    let paymentId;
    if (eventType === "payment.captured" || eventType === "order.paid") {
      const payment = event.payload?.payment?.entity;
      const order = event.payload?.order?.entity;
      paymentId = payment?.id;
      orderReference = payment?.notes?.orderReference || order?.notes?.orderReference || payment?.description?.match(/KNOTS-\d+-[A-Z0-9]+/)?.[0];
      let targetOrder;
      if (orderReference) {
        targetOrder = await db.getOrderByReference(orderReference);
      } else if (order?.id) {
        targetOrder = await db.getOrderByRazorpayOrderId(order.id);
      } else if (paymentId) {
        targetOrder = await db.getOrderByPaymentId(paymentId);
      }
      if (targetOrder) {
        orderReference = targetOrder.orderReference;
        if (targetOrder.status !== "PAID" || !targetOrder.shopify?.orderNumber) {
          targetOrder.status = "PAYMENT_CAPTURED_SHOPIFY_PENDING";
          targetOrder.razorpay = {
            ...targetOrder.razorpay || {},
            orderId: order?.id || targetOrder.razorpay?.orderId,
            paymentId: paymentId || targetOrder.razorpay?.paymentId,
            method: payment?.method || targetOrder.razorpay?.method,
            paidAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          await db.saveOrder(targetOrder);
          try {
            const shopifyOrder = await createShopifyAdminOrder(targetOrder, paymentId || "webhook_captured");
            targetOrder.status = "PAID";
            targetOrder.shopify = {
              orderId: shopifyOrder.orderId,
              orderNumber: shopifyOrder.orderNumber,
              createdAt: shopifyOrder.createdAt
            };
            await db.saveOrder(targetOrder);
            console.log(`[Webhook] Created Shopify order ${shopifyOrder.orderNumber} for ${targetOrder.orderReference}`);
          } catch (shopErr) {
            console.error(`[Webhook] Error creating Shopify order: ${shopErr.message}`);
            targetOrder.shopify = { error: shopErr.message };
            await db.saveOrder(targetOrder);
          }
        }
      }
    } else if (eventType === "payment_link.paid") {
      const pLink = event.payload?.payment_link?.entity;
      const payment = event.payload?.payment?.entity;
      paymentId = payment?.id;
      orderReference = pLink?.reference_id || pLink?.notes?.orderReference;
      const targetOrder = orderReference ? await db.getOrderByReference(orderReference) : await db.getOrderByPaymentLinkId(pLink?.id);
      if (targetOrder) {
        if (targetOrder.status !== "PAID" || !targetOrder.shopify?.orderNumber) {
          targetOrder.status = "PAID";
          targetOrder.razorpay = {
            ...targetOrder.razorpay || {},
            paymentLinkId: pLink?.id,
            paymentId,
            paidAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          await db.saveOrder(targetOrder);
          try {
            const shopifyOrder = await createShopifyAdminOrder(targetOrder, paymentId || "plink_captured");
            targetOrder.shopify = {
              orderId: shopifyOrder.orderId,
              orderNumber: shopifyOrder.orderNumber,
              createdAt: shopifyOrder.createdAt
            };
            await db.saveOrder(targetOrder);
          } catch (err) {
            console.error(`[Webhook] Payment link Shopify creation error: ${err.message}`);
          }
        }
      }
    }
    if (eventId) {
      await db.recordWebhookEvent({
        eventId,
        eventType,
        orderReference,
        razorpayPaymentId: paymentId,
        processedAt: (/* @__PURE__ */ new Date()).toISOString(),
        status: "SUCCESS"
      });
    }
    res.status(200).json({ status: "ok", event: eventType });
  } catch (error) {
    console.error("[Webhook] Unhandled error in webhook handler:", error);
    res.status(500).json({ error: "Webhook processing error", details: error.message });
  }
});
apiRouter.get("/orders/:orderReference", async (req, res) => {
  const { orderReference } = req.params;
  const order = await db.getOrderByReference(orderReference);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json({
    orderReference: order.orderReference,
    status: order.status,
    createdAt: order.createdAt,
    items: order.items,
    pricing: order.pricing,
    customer: {
      name: order.customer.name,
      email: order.customer.email,
      phone: order.customer.phone
    },
    shippingAddress: order.shippingAddress,
    razorpay: {
      orderId: order.razorpay?.orderId,
      paymentId: order.razorpay?.paymentId,
      paidAt: order.razorpay?.paidAt
    },
    shopify: {
      orderNumber: order.shopify?.orderNumber,
      createdAt: order.shopify?.createdAt,
      isCreated: Boolean(order.shopify?.orderNumber),
      error: order.shopify?.error
    }
  });
});
registerKnottyDashRoutes(apiRouter);
app.use("/api", apiRouter);
app.use("/", apiRouter);
var app_default = app;
export {
  apiRouter,
  app,
  app_default as default
};
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
