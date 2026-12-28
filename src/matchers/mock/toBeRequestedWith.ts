import type { local } from 'webdriver'

import { waitUntil, enhanceError, isAsymmetricMatcher, getAsymmetricMatcherValue } from '../../utils.js'
import { equals } from '../../jasmineUtils.js'
import { DEFAULT_OPTIONS } from '../../constants.js'
import { awaitMocks, getPerInstanceValues, hasSameInstanceNames, isInstanceMocks } from '../../util/multiRemoteUtils.js'
import { formatMultiRemoteInstanceNames, labelMultiRemoteValues } from '../../util/formatMessage.js'
import type { WdioMatcherContext, WdioMultiRemoteMockMaybePromise } from '../../types.js'
import type { AssertionResult, CommandOptions } from '../../publicTypes/options.js'
import type { MultiRemoteValues } from '../../publicTypes/expectWebdriverIO.js'
import { withDefaultOptions } from '../../util/commandOptionsUtils.js'

const STR_LIMIT = 80
const KEY_LIMIT = 12

interface RequestMock {
    request: local.NetworkRequestData,
    response: local.NetworkResponseData
    /**
     * Populated asynchronously by WebDriverInterception via `network.getData`.
     * Flat properties on the call object (not nested under `request`/`response`),
     * mirroring `WebdriverIO.Mock`'s `Response` type.
     */
    postData?: string
    body?: string
}

function reduceHeaders(headers: local.NetworkHeader[]) {
    return Object.entries(headers).reduce((acc, [, value]: [string, local.NetworkHeader]) => {
        acc[value.name] = value.value.value
        return acc
    }, {} as Record<string, string>)
}

export async function toBeRequestedWith(
    received: WebdriverIO.Mock,
    expectedValue?: ExpectWebdriverIO.RequestedWith,
    options?: CommandOptions
): Promise<AssertionResult>

/**
 * Multi-remote mocks (`multiRemoteBrowser.mock()`): every instance's mock must have a matching call,
 * or a call matching its own value with `expect.multiRemote({ chrome: { ... }, firefox: { ... } })`
 */
export async function toBeRequestedWith(
    received: WdioMultiRemoteMockMaybePromise,
    expectedValue?: ExpectWebdriverIO.RequestedWith | ExpectWebdriverIO.MultiRemotePartialMatcher<ExpectWebdriverIO.RequestedWith>,
    options?: CommandOptions
): Promise<AssertionResult>

export async function toBeRequestedWith(
    this: WdioMatcherContext,
    received: WebdriverIO.Mock | WdioMultiRemoteMockMaybePromise,
    expectedValue: ExpectWebdriverIO.RequestedWith | ExpectWebdriverIO.MultiRemotePartialMatcher<ExpectWebdriverIO.RequestedWith> = {},
    options: CommandOptions = DEFAULT_OPTIONS
) {
    const { expectation = 'called with', verb = 'be', isNot, matcherName = 'toBeRequestedWith' } = this

    options = withDefaultOptions(options)

    await options.beforeAssertion?.({
        matcherName,
        expectedValue,
        options,
    })

    // shared across every `waitUntil` iteration and the later message-building step, so a given
    // postData/body string is JSON.parsed at most once per assertion instead of once per read
    const parseCache: Map<string, ParsedJson> = new Map()

    // Per-instance values require `expect.multiRemote()`: a plain object is always a `RequestedWith`
    const perInstanceValues = getPerInstanceValues(expectedValue, { allowObjectExpectedValue: true }) as MultiRemoteValues<ExpectWebdriverIO.RequestedWith> | undefined
    const minifiedPerInstanceValues = perInstanceValues && labelMultiRemoteValues(
        Object.fromEntries(Object.entries(perInstanceValues).map(([name, value]) => [name, minifyRequestedWith(value)]))
    )
    // On a structural failure, the last call of a mock shows the fields of every per-instance value
    const allFields = perInstanceValues && mergeDefinedFields(Object.values(perInstanceValues))
    const lastCall = (mock: WebdriverIO.Mock, requestedWith = allFields) =>
        minifyRequestMock((mock.calls as RequestMock[]).at(-1), requestedWith, parseCache) || 'was not called'

    const mocks = await awaitMocks(received)
    let pass: boolean
    let message: string

    if (isInstanceMocks(mocks)) {
        const { names, mocks: instanceMocks } = mocks
        const expected = perInstanceValues ?? Object.fromEntries(names.map((name) => [name, expectedValue as ExpectWebdriverIO.RequestedWith]))
        const label = `${formatMultiRemoteInstanceNames(names)} mocks`

        if (perInstanceValues && !hasSameInstanceNames(perInstanceValues, names)) {
            // Per-instance values must name exactly the instances: no retry can fix it
            pass = !!isNot
            const actual = Object.fromEntries(instanceMocks.map((mock, index) => [names[index], lastCall(mock, perInstanceValues[names[index]])]))
            message = enhanceError(label, minifiedPerInstanceValues, labelMultiRemoteValues(actual), this, verb, expectation, '', options)
        } else {
            const results = await Promise.all(instanceMocks.map((mock, index) => checkRequestedWith(mock, expected[names[index]], options, !!isNot, parseCache)))
            // `pass` means "a matching call was found", `.not` being inverted downstream: strict on every instance,
            // so with `.not` no instance may have a matching call
            pass = isNot ? results.some((result) => result.pass) : results.every((result) => result.pass)
            const minifiedExpected = minifiedPerInstanceValues ?? labelMultiRemoteValues(Object.fromEntries(names.map((name) => [name, minifyRequestedWith(expected[name])])))
            const actual = Object.fromEntries(results.map((result, index) => [names[index], result.actual]))
            const payloadNeverCollected = names.filter((_, index) => !results[index].pass && results[index].payloadNeverCollected)
            message = enhanceError(label, minifiedExpected, labelMultiRemoteValues(actual), this, verb, expectation, '', options)
                + (!pass && !isNot && payloadNeverCollected.length > 0 ? payloadCollectionHint(mergeDefinedFields(payloadNeverCollected.map((name) => expected[name]))) : '')
        }
    } else if (perInstanceValues) {
        // Per-instance values can never match a single mock
        pass = !!isNot
        message = enhanceError('mock', minifiedPerInstanceValues, lastCall(mocks), this, verb, expectation, '', options)
    } else {
        expectedValue = expectedValue as ExpectWebdriverIO.RequestedWith
        const result = await checkRequestedWith(mocks, expectedValue, options, !!isNot, parseCache)
        pass = result.pass
        message = enhanceError(
            'mock',
            minifyRequestedWith(expectedValue),
            result.actual,
            this,
            verb,
            expectation,
            '',
            options
        ) + (!pass && !isNot && result.payloadNeverCollected ? payloadCollectionHint(expectedValue) : '')
    }

    const result: AssertionResult = {
        pass,
        message: (): string => message
    }

    await options.afterAssertion?.({
        matcherName,
        expectedValue,
        options,
        result
    })

    return result
}

/**
 * The fields of several expected values, in one value. Unlike `Object.assign()`, a field set to `undefined` in one value
 * does not remove the field of another value.
 */
const mergeDefinedFields = (values: ExpectWebdriverIO.RequestedWith[]): ExpectWebdriverIO.RequestedWith =>
    Object.assign({}, ...values.map((value) => Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined))))

/**
 * Whether the mock has a call matching the expected value, with the (minified) last call for the failure message.
 * `pass` always means "a matching call was found": `.not` only changes how long to wait for it.
 */
const checkRequestedWith = async (
    received: WebdriverIO.Mock,
    expectedValue: ExpectWebdriverIO.RequestedWith,
    options: CommandOptions,
    isNot: boolean,
    parseCache: Map<string, ParsedJson>
): Promise<{ pass: boolean, actual: unknown, payloadNeverCollected: boolean }> => {
    /**
     * `postData`/`body` are populated asynchronously (via a `network.getData` round-trip in
     * WebDriverInterception), so they may not be attached to a call yet at the very first check.
     * `.not` assertions normally check once, immediately (`wait: 0`), since a mock's call log only
     * grows and can't "become unmatched" - but that immediate check would race the payload
     * collection and could report a false pass. So when `postData`/`response` are part of the
     * expectation, give `.not` the same "wait for a match to appear" retry window a positive
     * assertion gets, instead of deciding on the first, possibly incomplete, snapshot of the call -
     * but ONLY while there's an actual pending candidate (a call that already matches everything
     * else and is just waiting on its body/postData to attach). If no call matches the non-payload
     * criteria at all, the outcome can't change by waiting, so the predicate below sets `abort` and
     * `waitUntil` resolves immediately - keeping the fast, single-check behavior for the common case
     * (wrong URL, no calls made, etc.) while still closing the race for the one case that needs it.
     * `pass` below always means "was a matching call found" either way - `.not` inversion is
     * handled downstream by the test framework, not by this function - so no extra inversion here,
     * only the retry direction passed into `waitUntil` changes.
     */
    const hasPayloadExpectation = expectedValue.postData !== undefined || expectedValue.response !== undefined
    const waitForPayloadOnNot = isNot && hasPayloadExpectation

    /**
     * a call matched everything except its payload, and that payload never arrived. Kept from the
     * final iteration so the failure message can explain *why* the body looks empty rather than
     * just diffing against `undefined` - see `payloadCollectionHint()`.
     */
    let payloadNeverCollected = false

    const { success: pass, actual } = await waitUntil(
        async () => {
            let lastCall: RequestMock | undefined
            let hasPendingPayloadCandidate = false
            for (const call of received.calls as RequestMock[]) {
                lastCall = call
                const matchesNonPayloadCriteria =
                    methodMatcher(call.request.method, expectedValue.method) &&
                    statusCodeMatcher(call.response.status, expectedValue.statusCode) &&
                    urlMatcher(call.request.url, expectedValue.url) &&
                    headersMatcher(reduceHeaders(call.request.headers), expectedValue.requestHeaders) &&
                    headersMatcher(reduceHeaders(call.response.headers), expectedValue.responseHeaders)

                if (!matchesNonPayloadCriteria) {
                    continue
                }

                if (
                    bodyMatcher(call.postData, expectedValue.postData, parseCache) &&
                    bodyMatcher(call.body, expectedValue.response, parseCache)
                ) {
                    return { success: true, subject: call, actual: call }
                }

                // this call matches everything else - if its body/postData hasn't attached yet,
                // it could still turn into a match once it does, so it's worth continuing to wait for
                if (
                    (expectedValue.postData !== undefined && call.postData === undefined) ||
                    (expectedValue.response !== undefined && call.body === undefined)
                ) {
                    hasPendingPayloadCandidate = true
                }
            }
            payloadNeverCollected = hasPendingPayloadCandidate
            return {
                success: false,
                subject: lastCall,
                actual: lastCall,
                abort: waitForPayloadOnNot && !hasPendingPayloadCandidate,
            }
        },
        waitForPayloadOnNot ? false : isNot,
        { ...options, wait: (isNot && !waitForPayloadOnNot) ? 0 : options.wait }
    )

    return {
        pass,
        actual: minifyRequestMock(actual as RequestMock | undefined, expectedValue, parseCache) || 'was not called',
        payloadNeverCollected,
    }
}

/**
 * Explain why a `postData`/`response` assertion is diffing against an empty body.
 *
 * A call matched every other criterion but its payload never arrived, which almost always means
 * the request/response body was never collected in the first place rather than that it genuinely
 * differed. Without this the user just sees a diff against `undefined` with no way to tell the two
 * apart.
 */
const payloadCollectionHint = (expectedValue: ExpectWebdriverIO.RequestedWith) => {
    const fields = [
        expectedValue.postData !== undefined ? 'postData' : undefined,
        expectedValue.response !== undefined ? 'response' : undefined,
    ].filter(Boolean).join(' and ')

    return `

A request matched every other criterion, but its body was never collected, so ${fields} could not be compared.
This usually means either:
  - webdriverio is older than v9.28.0, which did not populate \`mock.calls[].postData\` (upgrade to v9.28.0 or later), or
  - body collection is turned off via \`maxSpyCollectedBodySize: 0\` in your config (it defaults to 10MB - remove the override or raise it).`
}

/**
 * is actual method matching an expected method or methods
 */
const methodMatcher = (method: string, expected?: string | Array<string>) => {
    if (expected === undefined) {
        return true
    }
    if (!Array.isArray(expected)) {
        expected = [expected]
    }
    return expected
        .map((m) => {
            if (typeof m !== 'string') {
                return console.error('expect.toBeRequestedWith: unsupported value passed to method ' + m)
            }
            return m.toUpperCase()
        })
        .includes(method)
}

/**
 * is actual statusCode matching an expected statusCode or statusCodes
 */
const statusCodeMatcher = (statusCode: number, expected?: number | Array<number>) => {
    if (expected === undefined) {
        return true
    }
    if (!Array.isArray(expected)) {
        expected = [expected]
    }
    return expected.includes(statusCode)
}

/**
 * is actual url matching an expected condition
 */
const urlMatcher = (
    url: string,
    expected?: string | ExpectWebdriverIO.PartialMatcher<string> | ((url: string) => boolean)
) => {
    if (expected === undefined) {
        return true
    }
    if (typeof expected === 'function') {
        return expected(url)
    }
    return equals(url, expected)
}

/**
 * is headers url matching an expected condition
 */
const headersMatcher = (
    headers: Record<string, string>,
    expected?:
        | Record<string, string>
        | ExpectWebdriverIO.PartialMatcher<Record<string, string>>
        | ((headers: Record<string, string>) => boolean)
) => {
    /**
     * match with no headers were passed in as filter or
     * if header matcher is an empty object, match with no headers
     */
    if (
        expected === undefined ||
        typeof expected === 'object' && Object.keys(expected).length === 0
    ) {
        return true
    }
    /**
     * call function of provided
     */
    if (typeof expected === 'function') {
        return expected(headers)
    }
    return equals(headers, expected)
}

/**
 * a JSON-compatible expected value for `postData`/`response`, shared by every function that
 * needs to reason about "what shape of value is the user asserting against"
 */
type ExpectedBody =
    | string
    | boolean
    | number
    | null
    | ExpectWebdriverIO.JsonCompatible
    | ExpectWebdriverIO.PartialMatcher<string | ExpectWebdriverIO.JsonCompatible>

/**
 * is postData/response matching an expected condition
 *
 * Note: `body`/`postData` populate asynchronously and may still be `undefined` here on an early
 * `waitUntil` iteration - see the timing comment on `toBeRequestedWith` for how retries handle that.
 */
/** A method signature, so its parameter stays bivariant: the `postData` and `response` callbacks each type their own body */
type BodyPredicate = { match(body: string | Buffer | ExpectWebdriverIO.JsonCompatible | undefined): boolean }['match']

const bodyMatcher = (
    body: string | Buffer | ExpectWebdriverIO.JsonCompatible | undefined,
    expected: ExpectedBody | BodyPredicate | undefined,
    parseCache: Map<string, ParsedJson>
) => {
    if (typeof expected === 'undefined') {
        return true
    }
    if (typeof expected === 'function') {
        return expected(body)
    }
    if (typeof body === 'undefined') {
        return false
    }

    let parsedBody: unknown = body
    if (body instanceof Buffer) {
        parsedBody = body.toString()
    }

    // convert postData/body from string to JSON if expected value is JSON-like
    // (checked against the Buffer-normalized value, so JSON carried as a Buffer is parsed too)
    if (typeof parsedBody === 'string' && isExpectedJsonLike(expected)) {
        const parsed = parseJsonOnce(parsedBody, parseCache)

        // failed to parse string as JSON (a genuine parsed `null` must still be matchable)
        if (!parsed.ok) {
            return false
        }
        parsedBody = parsed.value
    }

    return equals(parsedBody, expected)
}

// `expect.any(Number)`/`expect.any(Boolean)`/`expect.any(Array)`/`expect.any(Object)` carry their
// constructor as the matcher's "sample" (not an instance of it), so `typeof actualSample` is
// 'function' - detect those specifically. `String` is deliberately excluded: a raw (unparsed)
// string already satisfies `expect.any(String)` without needing to go through JSON.parse first.
const JSON_LIKE_ANY_CONSTRUCTORS = new Set<unknown>([Number, Boolean, Array, Object])

const isExpectedJsonLike = (
    expected: ExpectedBody | Function | undefined
) => {
    if (typeof expected === 'undefined') {
        return false
    }

    // get matcher sample if expected value is a special matcher like `expect.objectContaining({ foo: 'bar })`
    const actualSample = isAsymmetricMatcher(expected)
        ? getAsymmetricMatcherValue(expected)
        : expected

    return (
        actualSample === null ||
        typeof actualSample === 'boolean' ||
        typeof actualSample === 'number' ||
        Array.isArray(actualSample) ||
        JSON_LIKE_ANY_CONSTRUCTORS.has(actualSample) ||
        (typeof actualSample === 'object' &&
            actualSample !== null &&
            actualSample instanceof RegExp === false)
    )
}

type ParsedJson = { ok: true, value: unknown } | { ok: false }

/**
 * `JSON.parse` a string at most once per assertion - `cache` is shared between the matching
 * step (`bodyMatcher`) and the message-building step (`minifyRequestMock`) so a failed/passing
 * assertion doesn't pay for parsing the same postData/body string twice.
 */
const parseJsonOnce = (jsonString: string, cache: Map<string, ParsedJson>): ParsedJson => {
    const cached = cache.get(jsonString)
    if (cached) {
        return cached
    }

    let result: ParsedJson
    try {
        result = { ok: true, value: JSON.parse(jsonString) }
    } catch {
        result = { ok: false }
    }
    cache.set(jsonString, result)
    return result
}

/**
 * resolve a raw postData/body string to its parsed JSON value for display, falling back to the
 * raw string when it isn't JSON-like or fails to parse
 */
const resolveBodyForDisplay = (
    raw: string | undefined,
    expectedForField: ExpectedBody | Function | undefined,
    parseCache: Map<string, ParsedJson>
): unknown => {
    if (typeof raw !== 'string' || !isExpectedJsonLike(expectedForField)) {
        return raw
    }
    const parsed = parseJsonOnce(raw, parseCache)
    return parsed.ok ? parsed.value : raw
}

/**
 * shorten long url, headers, postData, body
 */
const minifyRequestMock = (
    requestMock: RequestMock | undefined,
    requestedWith: ExpectWebdriverIO.RequestedWith = {},
    parseCache: Map<string, ParsedJson> = new Map()
) => {
    if (requestMock === undefined) {
        return requestMock
    }

    const r: Record<string, unknown> = {
        url: requestMock.request.url,
        method: requestMock.request.method,
        statusCode: requestMock.response.status,
        // by name, as `headersMatcher()` compares them
        requestHeaders: reduceHeaders(requestMock.request.headers),
        responseHeaders: reduceHeaders(requestMock.response.headers),
        postData: resolveBodyForDisplay(requestMock.postData, requestedWith.postData, parseCache),
        response: resolveBodyForDisplay(requestMock.body, requestedWith.response, parseCache),
    }

    deleteUndefinedValues(r, requestedWith)

    return minifyRequestedWith(r)
}

/**
 * shorten long url, headers, postData, response
 * and transform Function/Matcher to string
 */
const minifyRequestedWith = (r: ExpectWebdriverIO.RequestedWith) => {
    const result = {
        url: requestedWithParamToString(r.url),
        method: r.method,
        statusCode: r.statusCode,
        requestHeaders: requestedWithParamToString(r.requestHeaders, shortenJson),
        responseHeaders: requestedWithParamToString(r.responseHeaders, shortenJson),
        postData: requestedWithParamToString(r.postData, shortenJson),
        response: requestedWithParamToString(r.response, shortenJson),
    }

    deleteUndefinedValues(result)

    return result
}

/**
 * transform Function/Matcher/JSON to string if needed
 */
const requestedWithParamToString = (
    param: ExpectedBody | ExpectWebdriverIO.PartialMatcher<string> | Function | undefined,
    transformFn?: (param: ExpectWebdriverIO.JsonCompatible) => ExpectWebdriverIO.JsonCompatible | string
) => {
    if (param === undefined) {
        return
    }

    if (typeof param === 'function') {
        param = param.toString()
    } else if (isAsymmetricMatcher(param)) {
        const sample = getAsymmetricMatcherValue(param)
        const sampleString = typeof sample === 'string' ? sample : sample instanceof RegExp ? sample.toString() : JSON.stringify(sample) || sample?.toString()
        return `${param.constructor.name} ${sampleString || ''}`
    } else if (transformFn && typeof param === 'object' && param !== null) {
        param = transformFn(param as ExpectWebdriverIO.JsonCompatible)
    }

    if (typeof param === 'string') {
        param = shortenString(param)
    }

    return param
}

/**
 * shorten object key/values and decrease array size
 * ex: `{ someVeryLongKey: 'someVeryLongValue' }` -> `{ som..Key: 'som..lue' }`
 */
const shortenJson = (
    obj: ExpectWebdriverIO.JsonCompatible,
    lengthLimit = STR_LIMIT * 2,
    keyLimit = KEY_LIMIT
): ExpectWebdriverIO.JsonCompatible => {
    if (JSON.stringify(obj).length < lengthLimit) {
        return obj
    }

    if (Array.isArray(obj)) {
        const firstItem: object | string =
            typeof obj[0] === 'object' && obj[0] !== null
                ? shortenJson(obj[0], lengthLimit / 2, keyLimit / 4)
                : shortenString(JSON.stringify(obj[0]))
        return [firstItem, `... ${obj.length - 1} more items`] as string[]
    }

    const minifiedObject: Record<string, unknown> = {}
    const entries = Object.entries(obj)

    if (keyLimit >= 4) {
        entries.slice(0, keyLimit).forEach(([k, v]) => {
            if (typeof v === 'object' && v !== null) {
                v = shortenJson(v, lengthLimit / 2, keyLimit / 4)
            } else if (typeof v === 'string') {
                v = shortenString(v, 16)
            }
            minifiedObject[shortenString(k, 24)] = v
        })
    }
    if (entries.length > keyLimit) {
        minifiedObject['...'] = `${entries.length} items in total`
    }

    return minifiedObject as ExpectWebdriverIO.JsonCompatible
}

/**
 * shorten string
 * ex: '1234567890' -> '12..90'
 */
const shortenString = (str: string, limit = STR_LIMIT) => {
    return str.length > limit ? str.substring(0, limit / 2 - 1) + '..' + str.substr(1 - limit / 2) : str
}

const deleteUndefinedValues = (obj: Record<string, unknown>, baseline = obj) => {
    Object.keys(obj).forEach((k) => {
        if (baseline[k] === undefined) {
            delete obj[k]
        }
    })
}
