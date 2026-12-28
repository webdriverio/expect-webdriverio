import { vi, test, describe, expect, beforeEach, afterEach } from 'vitest'

import { toBeRequestedWith } from '../../../src/matchers/mock/toBeRequestedWith.js'
import type { local } from 'webdriver'
import { jasmine } from '../../__fixtures__/jasmine.js'
import stripAnsi from 'strip-ansi'
import { multiRemoteMockFactory, setWdioKind } from '../../__mocks__/@wdio/globals.js'
import { multiRemote } from '../../../src/api/index.js'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'

vi.mock('@wdio/globals')

// mirrors `RequestMock` in src/matchers/mock/toBeRequestedWith.ts - `postData`/`body` are flat
// properties attached to the call object by WebDriverInterception, not part of the BiDi types
type MockCallFixture = local.NetworkAuthRequiredParameters & { postData?: string, body?: string | Buffer }

interface Scenario {
    name: string
    mocks: MockCallFixture[]
    pass: boolean
    params: ExpectWebdriverIO.RequestedWith
}

class TestMock {
    _calls: MockCallFixture[]

    constructor() {
        this._calls = []
    }
    get calls() {
        return this._calls
    }
}
setWdioKind(TestMock.prototype, 'mock')

function reduceHeaders(headers: local.NetworkHeader[]) {
    return Object.entries(headers).reduce((acc, [, value]: [string, local.NetworkHeader]) => {
        acc[value.name] = value.value.value
        return acc
    }, {} as Record<string, string>)
}

const authKey = 'Bearer ' + '2'.repeat(128)

const mockGet: MockCallFixture = {
    request: {
        url: 'http://localhost:8080/api/search?pages=20',
        method: 'GET',
        request: '123',
        headersSize: 123,
        bodySize: 123,
        timings: {} as any,
        cookies: [],
        headers: [{
            name: 'Authorization',
            value: { type: 'string', value: authKey }
        }, {
            name: 'foo',
            value: { type: 'string', value: 'bar' }
        }]
    },
    response: {
        headers: {},
        status: 200,
    } as any,
    body: JSON.stringify({
        total: 100,
        page: 1,
        data: {
            aLongValue1: {
                k1: { value1: 'bar1' },
                k2: { value2: 'bar2' },
            },
            foo: { id: 1 },
            bar: { id: 2 },
            longValue2: { value: 'foo2' },
            longValue3: { value: 'foo3' },
        },
    }),
} as any

const mockPost: MockCallFixture = {
    request: {
        url: 'https://my-app/api/add-tags',
        method: 'POST',
        request: '123',
        headersSize: 123,
        bodySize: 123,
        timings: {} as any,
        cookies: [],
        headers: [{
            name: 'Authorization',
            value: { type: 'string', value: authKey }
        }, {
            name: 'foo',
            value: { type: 'string', value: 'bar' }
        }, {
            name: 'Accept',
            value: { type: 'string', value: '*' }
        }],
    },
    response: {
        status: 201,
        headers: []
    } as any,
    body: JSON.stringify([
        { id: 1, name: 'foo' },
        { id: 2, name: 'bar' },
    ]),
    postData: JSON.stringify([{ id: 1 }, { search: { name: 'bar' } }]),
} as any

describe(toBeRequestedWith, () => {
    let thisNotContext: { isNot: true,  toBeRequestedWith: typeof toBeRequestedWith }
    let thisContext: { isNot: false,  toBeRequestedWith: typeof toBeRequestedWith }

    beforeEach(() => {
        thisContext = { isNot: false,  toBeRequestedWith }
        thisNotContext = { isNot: true,  toBeRequestedWith }
    })

    test('wait for success, exact match', async () => {
        const mock: any = new TestMock()

        setTimeout(() => {
            mock.calls.push({ ...mockGet })
        }, 5)
        setTimeout(() => {
            mock.calls.push({ ...mockGet }, { ...mockPost })
        }, 15)

        const params = {
            url: mockPost.request.url,
            method: mockPost.request.method,
            requestHeaders: {},
            statusCode: mockPost.response.status,
            responseHeaders: {},
            postData: mockPost.postData,
            response: JSON.parse(mockPost.body as string),
        }

        const beforeAssertion = vi.fn()
        const afterAssertion = vi.fn()

        const result = await thisContext.toBeRequestedWith(mock, params, { beforeAssertion, afterAssertion, wait: 500 })

        expect(result.pass).toBe(true)
        expect(beforeAssertion).toHaveBeenCalledWith({
            matcherName: 'toBeRequestedWith',
            expectedValue: params,
            options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 },
        })
        expect(afterAssertion).toHaveBeenCalledWith({
            matcherName: 'toBeRequestedWith',
            expectedValue: params,
            options: { ...DEFAULT_OPTIONS, beforeAssertion, afterAssertion, wait: 500 },
            result
        })
    })

    test('wait for failure', async () => {
        const mock: any = new TestMock()

        setTimeout(() => {
            mock.calls.push({ ...mockGet }, { ...mockPost })
        }, 15)

        const params = {
            url: 'post.url',
            method: 'post.method',
            requestHeaders: {},
            responseHeaders: {},
            postData: {},
            response: 'post.body',
        }

        const result = await toBeRequestedWith(mock, params, { wait: 20 })
        expect(result.pass).toBe(false)
    })

    test('wait for NOT - failure with empty params and pass expected to be true', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockGet }, { ...mockPost })
        setTimeout(() => {
            mock.calls.push({ ...mockGet }, { ...mockPost })
        }, 10)

        const result = await thisNotContext.toBeRequestedWith(mock, {}, { wait: 20 })
        expect(result.pass).toBe(true) // failure, boolean inverted later because of .not
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock not to be called with

Expected [not]: {}
Received      : {}`
        )
    })

    test('wait for NOT - success with pass expected to be false', async () => {
        const mock: any = new TestMock()

        setTimeout(() => {
            mock.calls.push({ ...mockGet }, { ...mockPost })
        }, 10)

        const result = await thisNotContext.toBeRequestedWith(mock, { method: 'DELETE' }, { wait: 20 })
        expect(result.pass).toBe(false) // success, boolean inverted later because of .not
    })

    test('wait for NOT - fails when a matching payload is attached after a delay', async () => {
        const mock: any = new TestMock()

        // Simulate real WebDriverInterception timing: the call is already recorded (method/url/
        // headers resolve synchronously) but its response body is attached to the *same* object
        // slightly later via a separate `network.getData` round-trip.
        const call: any = { ...mockPost, body: undefined }
        mock.calls.push(call)

        setTimeout(() => {
            call.body = mockPost.body
        }, 10)

        const result = await thisNotContext.toBeRequestedWith(mock, {
            url: mockPost.request.url,
            response: JSON.parse(mockPost.body as string),
        }, { wait: 200 })

        // a matching call did eventually happen, so `.not` must not silently pass just because
        // the payload hadn't arrived yet at the first check
        expect(result.pass).toBe(true) // matched, boolean inverted later because of .not
    })

    test('wait for NOT - resolves immediately when nothing could possibly match (no perf regression)', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost, body: undefined })

        const start = Date.now()
        const result = await thisNotContext.toBeRequestedWith(mock, {
            url: 'https://completely-different-endpoint',
            response: { foo: 'bar' },
        }, { wait: 1000 })
        const elapsed = Date.now() - start

        // url never matches, so there's no candidate whose payload could still turn this into a
        // match - this must resolve well under the 1000ms wait, not block for the full window
        expect(result.pass).toBe(false) // no match found, boolean inverted later because of .not
        expect(elapsed).toBeLessThan(500)
    })

    test('wait for NOT - still waits out the full window when a pending candidate exists but never resolves', async () => {
        const mock: any = new TestMock()
        // matches url, but body never arrives within the wait window
        mock.calls.push({ ...mockPost, body: undefined })

        const start = Date.now()
        const result = await thisNotContext.toBeRequestedWith(mock, {
            url: mockPost.request.url,
            response: { foo: 'bar' },
        }, { wait: 300 })
        const elapsed = Date.now() - start

        // a pending candidate exists (url matches, body not attached yet), so this correctly
        // waits out the full window before concluding no match - this is the known residual limit
        expect(result.pass).toBe(false) // no match found, boolean inverted later because of .not
        expect(elapsed).toBeGreaterThanOrEqual(200)
    })

    const scenarios: Scenario[] = [
        // success
        {
            name: 'success, url only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                url: mockPost.request.url,
            },
        },
        {
            name: 'success, method only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                method: ['DELETE', 'PUT', mockPost.request.method, 'GET'],
            },
        },
        {
            name: 'success, statusCode only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                statusCode: [203, 200, 201],
            },
        },
        {
            name: 'success, requestHeaders only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                requestHeaders: {
                    Authorization: authKey,
                    foo: 'bar',
                    Accept: '*'
                },
            },
        },
        {
            name: 'success, responseHeaders only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                responseHeaders: {},
            },
        },
        {
            name: 'success, postData only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                postData: JSON.parse(mockPost.postData as string),
            },
        },
        {
            name: 'success, response only',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                response: mockPost.body,
            },
        },
        // failure
        {
            name: 'failure, url only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                url: '/api/api',
            },
        },
        {
            name: 'failure, method only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                method: ['DELETE', 'PUT'],
            },
        },
        {
            name: 'failure, statusCode only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                statusCode: [400, 401],
            },
        },
        {
            name: 'failure, requestHeaders only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                requestHeaders: { Cache: 'false' },
            },
        },
        {
            name: 'failure, responseHeaders only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                responseHeaders: { Cache: 'false' },
            },
        },
        {
            name: 'failure, postData only',
            mocks: [{ ...mockPost }],
            pass: false,
            params: {
                postData: 'foobar',
            },
        },
        {
            name: 'failure, response only',
            mocks: [{ ...mockGet }],
            pass: false,
            params: {
                response: { foobar: true },
            },
        },
        // special matcher
        {
            name: 'special matcher, url',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                url: expect.stringMatching(/.*\/API\/.*/i),
            },
        },
        {
            name: 'special matcher, headers',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                requestHeaders: expect.objectContaining({
                    Authorization: expect.stringContaining('Bearer '),
                }),
            },
        },
        {
            name: 'special matcher, postData',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                postData: expect.stringMatching('"search"'),
            },
        },
        {
            name: 'special matcher, response',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                response: expect.arrayContaining([expect.objectContaining({ id: 2 })]),
            },
        },
        // function
        {
            name: 'function, url',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                url: (url: string) => url.startsWith('https'),
            },
        },
        {
            name: 'function, headers',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                requestHeaders: (headers: Record<string, string>) => headers.foo === 'bar',
            },
        },
        {
            name: 'function, postData',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                postData: (r: string) => (JSON.parse(r) as Array<Record<string, unknown>>).length === 2,
            },
        },
        {
            name: 'function, response',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                response: (r: string) => r.includes('id') && r.includes('name'),
            },
        },
        // no postData
        {
            name: 'no postData',
            mocks: [{ ...mockGet }],
            pass: false,
            params: {
                postData: 'something',
            },
        },
        // body is not a JSON
        {
            name: 'body as string',
            mocks: [{ ...mockGet, body: 'asd' }],
            pass: true,
            params: {
                response: 'asd',
            },
        },
        {
            name: 'body as Buffer',
            mocks: [{ ...mockGet, body: Buffer.from('asd') }],
            pass: true,
            params: {
                response: 'asd',
            },
        },
        {
            name: 'body as JSON',
            mocks: [{ ...mockGet, body: 'asd' }],
            pass: false,
            params: {
                response: { foo: 'bar' },
            },
        },
        // JSON body carried as a Buffer must still be parsed (normalized value, not the raw Buffer)
        {
            name: 'body as JSON Buffer',
            mocks: [{ ...mockGet, body: Buffer.from(JSON.stringify({ foo: 'bar' })) }],
            pass: true,
            params: {
                response: { foo: 'bar' },
            },
        },
        // primitive JSON bodies (boolean/number/null) must be JSON-like and matchable
        {
            name: 'body as JSON primitive - number',
            mocks: [{ ...mockGet, body: '42' }],
            pass: true,
            params: {
                response: 42,
            },
        },
        {
            name: 'body as JSON primitive - mismatched number',
            mocks: [{ ...mockGet, body: '42' }],
            pass: false,
            params: {
                response: 43,
            },
        },
        {
            name: 'body as JSON primitive - boolean',
            mocks: [{ ...mockGet, body: 'true' }],
            pass: true,
            params: {
                response: true,
            },
        },
        // a genuinely parsed JSON `null` must remain matchable, not be confused with parse failure
        {
            name: 'body as JSON primitive - null',
            mocks: [{ ...mockGet, body: 'null' }],
            pass: true,
            params: {
                response: null,
            },
        },
        // `expect.any(Number/Boolean)` carries its constructor as the matcher sample (not an
        // instance), so it must still be recognized as JSON-like or the raw string body never
        // gets parsed and the match fails against an otherwise-valid primitive payload
        {
            name: 'special matcher, response as expect.any(Number) against a JSON number body',
            mocks: [{ ...mockGet, body: '42' }],
            pass: true,
            params: {
                response: expect.any(Number),
            },
        },
        {
            name: 'special matcher, response as expect.any(Boolean) against a JSON boolean body',
            mocks: [{ ...mockGet, body: 'true' }],
            pass: true,
            params: {
                response: expect.any(Boolean),
            },
        },
        {
            name: 'special matcher, postData as expect.any(Array) against a JSON array body',
            mocks: [{ ...mockPost }],
            pass: true,
            params: {
                postData: expect.any(Array),
            },
        },
    ]

    scenarios.forEach((scenario) => {
        test(scenario.name, async () => {
            const mock: any = new TestMock()
            mock.calls.push(...scenario.mocks)

            const result = await toBeRequestedWith(mock, scenario.params as any)
            expect(result.pass).toBe(scenario.pass)
        })
    })

    describe('error messages', () => {
        const consoleError = global.console.error
        beforeEach(() => {
            global.console.error = vi.fn()
        })

        test('unsupported method', async () => {
            const mock: any = new TestMock()
            mock.calls.push({ ...mockGet })

            const result = await toBeRequestedWith(mock, { method: 1234 } as any)
            expect(result.pass).toBe(false)
            expect(global.console.error).toHaveBeenCalledWith(
                'expect.toBeRequestedWith: unsupported value passed to method 1234'
            )
        })

        afterEach(() => {
            global.console.error = consoleError
        })
    })

    describe('uncollected body diagnostics', () => {
        test('hints at the likely cause when a matching call never got its body collected', async () => {
            const mock: any = new TestMock()
            // matches url/method, but the body was never collected (old webdriverio, or
            // `maxSpyCollectedBodySize: 0`)
            mock.calls.push({ ...mockPost, postData: undefined, body: undefined })

            const result = await thisContext.toBeRequestedWith(mock, {
                url: mockPost.request.url,
                response: { foo: 'bar' },
            }, { wait: 0 })

            expect(result.pass).toBe(false)
            const message = stripAnsi(result.message())
            expect(message).toContain('its body was never collected')
            expect(message).toContain('response could not be compared')
            expect(message).toContain('v9.28.0')
            expect(message).toContain('maxSpyCollectedBodySize')
        })

        test('names both fields when postData and response are asserted together', async () => {
            const mock: any = new TestMock()
            mock.calls.push({ ...mockPost, postData: undefined, body: undefined })

            const result = await thisContext.toBeRequestedWith(mock, {
                url: mockPost.request.url,
                postData: { a: 1 },
                response: { foo: 'bar' },
            }, { wait: 0 })

            expect(stripAnsi(result.message())).toContain('postData and response could not be compared')
        })

        test('does not hint when the body was collected but genuinely differs', async () => {
            const mock: any = new TestMock()
            mock.calls.push({ ...mockPost })

            const result = await thisContext.toBeRequestedWith(mock, {
                url: mockPost.request.url,
                response: { totally: 'different' },
            }, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).not.toContain('never collected')
        })

        test('does not hint when the failure is unrelated to the payload', async () => {
            const mock: any = new TestMock()
            mock.calls.push({ ...mockPost, postData: undefined, body: undefined })

            // url never matches, so the payload is not why this failed
            const result = await thisContext.toBeRequestedWith(mock, {
                url: 'https://not-the-endpoint',
                response: { foo: 'bar' },
            }, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).not.toContain('never collected')
        })
    })

    test('message', async () => {
        const mock: any = new TestMock()

        const requested = await thisContext.toBeRequestedWith(mock, {
            url: () => false,
            method: ['DELETE', 'PUT'],
            requestHeaders: reduceHeaders(mockPost.request.headers),
            responseHeaders: reduceHeaders(mockPost.response.headers),
            postData: expect.anything(),
            response: [...Array(50).keys()].map((_, id) => ({ id, name: `name_${id}` })),
        })
        expect(requested.pass).toBe(false)
        expect(stripAnsi(requested.message())).toEqual(`\
Expect mock to be called with

Expected: {"method": ["DELETE", "PUT"], "postData": "Anything ", "requestHeaders": {"Accept": "*", "Authorization": "Bearer ..2222222", "foo": "bar"}, "response": [{"id": 0, "name": "name_0"}, "... 49 more items"], "responseHeaders": {}, "url": "() => false"}
Received: "was not called"`
        )

        mock.calls.push(mockPost)
        const notRequested = await thisNotContext.toBeRequestedWith(mock, {
            url: () => true,
            method: mockPost.request.method,
        })

        expect(stripAnsi(notRequested.message())).toBe(
            `Expect mock not to be called with

- Expected [not]  - 1
+ Received        + 1

  Object {
    "method": "POST",
-   "url": "() => true",
+   "url": "https://my-app/api/add-tags",
  }`
        )
    })

    test('with jasmine stringContaining asymmetric matchers', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost })

        const result = await thisContext.toBeRequestedWith(mock, {
            url: jasmine.stringContaining('/API/'),
        })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 1
+ Received  + 1

  Object {
-   "url": "StringContaining /API/",
+   "url": "https://my-app/api/add-tags",
  }`)
    })

    test('with jasmine objectContaining asymmetric matchers', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost })

        const result = await thisContext.toBeRequestedWith(mock, {
            requestHeaders: jasmine.objectContaining({
                Authorization: 'test',
            }),
        })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 1
+ Received  + 5

  Object {
-   "requestHeaders": "ObjectContaining {\\"Authorization\\":\\"test\\"}",
+   "requestHeaders": Object {
+     "Accept": "*",
+     "Authorization": "Bearer ..2222222",
+     "foo": "bar",
+   },
  }`)
    })

    test('with jasmine stringMatching asymmetric matchers', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost })

        const result = await thisContext.toBeRequestedWith(mock, {
            url: jasmine.stringMatching(/\/api\/foo1$/),
        })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 1
+ Received  + 1

  Object {
-   "url": "StringMatching /\\\\/api\\\\/foo1$/",
+   "url": "https://my-app/api/add-tags",
  }`)
    })

    test('shows the received response headers by name', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost, response: { ...mockPost.response, headers: [{ name: 'Content-Type', value: { type: 'string', value: 'application/json' } }] } })

        const result = await thisContext.toBeRequestedWith(mock, {
            responseHeaders: { 'Content-Type': 'text/html' },
        }, { wait: 0 })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 1
+ Received  + 1

  Object {
    "responseHeaders": Object {
-     "Content-Type": "text/html",
+     "Content-Type": "application/json",
    },
  }`)
    })

    test('shows the expected and received status code', async () => {
        const mock: any = new TestMock()
        mock.calls.push({ ...mockPost })

        const result = await thisContext.toBeRequestedWith(mock, {
            url: mockPost.request.url,
            statusCode: [200, 204],
        }, { wait: 0 })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 4
+ Received  + 1

  Object {
-   "statusCode": Array [
-     200,
-     204,
-   ],
+   "statusCode": 201,
    "url": "https://my-app/api/add-tags",
  }`)
    })

})

describe('toBeRequestedWith on multi-remote mocks', () => {
    const thisContext = { isNot: false, toBeRequestedWith }
    const thisNotContext = { isNot: true, toBeRequestedWith }
    const expected = { url: mockGet.request.url, method: mockGet.request.method }

    const mockWithCalls = (calls: MockCallFixture[]) => {
        const mock = new TestMock()
        mock.calls.push(...calls.map((call) => ({ ...call })))
        return mock as unknown as WebdriverIO.Mock
    }

    /** Like `multiRemoteBrowser.mock()`: one mock per instance, with the given calls */
    const multiRemoteMockWithCalls = (calls: Record<string, MockCallFixture[]>) =>
        multiRemoteMockFactory(Object.fromEntries(Object.entries(calls).map(([name, mockCalls]) => [name, mockWithCalls(mockCalls)])))

    test('passes when every instance\'s mock has a matching call', async () => {
        const result = await thisContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockPost, mockGet] }), expected, { wait: 0 })

        expect(result.pass).toBe(true)
    })

    test('passes with a promise of a MultiRemoteMock, like a not-awaited mock()', async () => {
        const result = await thisContext.toBeRequestedWith(Promise.resolve(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockGet] })), expected, { wait: 0 })

        expect(result.pass).toBe(true)
    })

    test('fails with a per-instance message when an instance\'s mock has no matching call', async () => {
        const result = await thisContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [] }), expected, { wait: 0 })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<chrome, firefox> mocks to be called with

- Expected  - 4
+ Received  + 1

  Multi-remote values {
    "chrome": Object {
      "method": "GET",
      "url": "${mockGet.request.url}",
    },
-   "firefox": Object {
-     "method": "GET",
-     "url": "${mockGet.request.url}",
-   },
+   "firefox": "was not called",
  }`)
    })

    test('names the mocks by the instances of the MultiRemoteMock, in its order', async () => {
        const result = await thisContext.toBeRequestedWith(multiRemoteMockWithCalls({ firefox: [], chrome: [mockGet] }), expected, { wait: 0 })

        expect(result.pass).toBe(false)
        expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<firefox, chrome> mocks to be called with

- Expected  - 4
+ Received  + 1

  Multi-remote values {
    "chrome": Object {
      "method": "GET",
      "url": "${mockGet.request.url}",
    },
-   "firefox": Object {
-     "method": "GET",
-     "url": "${mockGet.request.url}",
-   },
+   "firefox": "was not called",
  }`)
    })

    test('rejects an array of mocks, also with .not: a multi-remote mock() is a MultiRemoteMock', async () => {
        const mocks = [mockWithCalls([mockGet]), mockWithCalls([mockGet])] as unknown as WebdriverIO.Mock

        await expect(thisContext.toBeRequestedWith(mocks, expected, { wait: 0 })).rejects.toThrow('Expected a mock or a multi-remote mock, received an array')
        await expect(thisNotContext.toBeRequestedWith(mocks, expected, { wait: 0 })).rejects.toThrow('Expected a mock or a multi-remote mock, received an array')
    })

    test('fails with .not when only some instances\' mocks have a matching call', async () => {
        const result = await thisNotContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockPost] }), expected, { wait: 0 })

        expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
    })

    test('passes with .not when no instance\'s mock has a matching call', async () => {
        const result = await thisNotContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockPost], firefox: [] }), expected, { wait: 0 })

        expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
    })

    describe('given one expected value per instance with expect.multiRemote()', () => {
        const expectedGet = { url: mockGet.request.url, method: 'GET' }
        const expectedPost = { url: mockPost.request.url, method: 'POST' }

        /** Counts the reads of `calls`: more than one read per instance means the matcher retried */
        const countReads = (mock: WebdriverIO.MultiRemoteMock) => {
            let reads = 0
            for (const name of mock.instances) {
                const instanceMock = mock.getInstance(name) as unknown as TestMock
                const calls = instanceMock.calls
                Object.defineProperty(instanceMock, 'calls', { get: () => { reads++; return calls } })
            }
            return () => reads
        }

        test('passes when each instance\'s mock has a call matching its own value', async () => {
            const result = await thisContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockPost] }), multiRemote({ chrome: expectedGet, firefox: expectedPost }), { wait: 0 })

            expect(result.pass).toBe(true)
        })

        test('fails with a per-instance message when an instance\'s mock has no call matching its own value', async () => {
            const result = await thisContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockGet] }), multiRemote({ chrome: expectedGet, firefox: expectedPost }), { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<chrome, firefox> mocks to be called with

- Expected  - 2
+ Received  + 2

  Multi-remote values {
    "chrome": Object {
      "method": "GET",
      "url": "${mockGet.request.url}",
    },
    "firefox": Object {
-     "method": "POST",
-     "url": "${mockPost.request.url}",
+     "method": "GET",
+     "url": "${mockGet.request.url}",
    },
  }`)
        })

        test('fails with .not when only some instances\' mocks have a call matching their own value', async () => {
            const result = await thisNotContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockGet] }), multiRemote({ chrome: expectedGet, firefox: expectedPost }), { wait: 0 })

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
        })

        test('passes with .not when no instance\'s mock has a call matching its own value', async () => {
            const result = await thisNotContext.toBeRequestedWith(multiRemoteMockWithCalls({ chrome: [mockPost], firefox: [mockGet] }), multiRemote({ chrome: expectedGet, firefox: expectedPost }), { wait: 0 })

            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
        })

        test('fails strictly without retry when the values do not name exactly the instances, also with .not', async () => {
            const unknownName = multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [] })
            const reads = countReads(unknownName)

            const result = await thisContext.toBeRequestedWith(unknownName, multiRemote({ chrome: expectedGet, safari: expectedGet }), { wait: 100, interval: 10 })

            expect(result.pass).toBe(false)
            expect(reads()).toBe(2) // one read per instance, for the actual value of the message
            expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<chrome, firefox> mocks to be called with

- Expected  - 4
+ Received  + 1

  Multi-remote values {
    "chrome": Object {
      "method": "GET",
      "url": "${mockGet.request.url}",
    },
-   "safari": Object {
-     "method": "GET",
-     "url": "${mockGet.request.url}",
-   },
+   "firefox": "was not called",
  }`)

            const missingName = multiRemoteMockWithCalls({ chrome: [mockGet], firefox: [mockGet] })
            expect((await thisContext.toBeRequestedWith(missingName, multiRemote({ chrome: expectedGet }), { wait: 0 })).pass).toBe(false)
            expect((await thisNotContext.toBeRequestedWith(missingName, multiRemote({ chrome: expectedGet }), { wait: 0 })).pass).toBe(true) // failure with `.not`
        })

        test('fails on a single mock, also with .not', async () => {
            // The types of a single mock reject per-instance values
            const perInstance = multiRemote({ chrome: expectedGet }) as ExpectWebdriverIO.RequestedWith
            const result = await thisContext.toBeRequestedWith(mockWithCalls([mockGet]), perInstance, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toContain('Multi-remote values {')
            expect((await thisNotContext.toBeRequestedWith(mockWithCalls([mockGet]), perInstance, { wait: 0 })).pass).toBe(true) // failure with `.not`
        })

        test('hints at the uncollected body with the fields of the per-instance values', async () => {
            const result = await thisContext.toBeRequestedWith(
                multiRemoteMockWithCalls({ chrome: [{ ...mockPost, postData: undefined }], firefox: [{ ...mockPost, body: undefined }] }),
                multiRemote({ chrome: { ...expectedPost, postData: { foo: 'bar' } }, firefox: expectedPost }),
                { wait: 0 }
            )

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toContain('its body was never collected, so postData could not be compared')
        })

        test('hints at the uncollected body with every field, also when another instance sets it to undefined', async () => {
            const result = await thisContext.toBeRequestedWith(
                multiRemoteMockWithCalls({ chrome: [{ ...mockPost, postData: undefined }], firefox: [{ ...mockPost, body: undefined }] }),
                multiRemote({ chrome: { ...expectedPost, postData: { foo: 'bar' } }, firefox: { ...expectedPost, postData: undefined, response: { foo: 'bar' } } }),
                { wait: 0 }
            )

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toContain('its body was never collected, so postData and response could not be compared')
        })

        test('shows every field of the per-instance values in the last call of a single mock, also when an instance sets it to undefined', async () => {
            const perInstance = multiRemote({ chrome: { method: 'GET' }, firefox: { method: undefined, url: mockGet.request.url } }) as ExpectWebdriverIO.RequestedWith
            const result = await thisContext.toBeRequestedWith(mockWithCalls([mockGet]), perInstance, { wait: 0 })

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect mock to be called with

- Expected  - 5
+ Received  + 1

- Multi-remote values {
-   "chrome": Object {
+ Object {
    "method": "GET",
-   },
-   "firefox": Object {
    "url": "${mockGet.request.url}",
-   },
  }`)
        })
    })
})
