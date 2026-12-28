import { vi, test, expect, describe, beforeEach } from 'vitest'
import { browser, multiRemoteBrowser } from '@wdio/globals'

import { toHaveClipboardText } from '../../../src/matchers/browser/toHaveClipboardText'
import { browserFactory, browsingContextFactory } from '../../__mocks__/@wdio/globals'
import stripAnsi from 'strip-ansi'
import { DEFAULT_OPTIONS } from '../../../src/constants.js'

vi.mock('@wdio/globals')

const beforeAssertion = vi.fn()
const afterAssertion = vi.fn()

describe(toHaveClipboardText, () => {
    let thisContext: { toHaveClipboardText: typeof toHaveClipboardText }
    let thisNotContext: { isNot: true,  toHaveClipboardText: typeof toHaveClipboardText }

    beforeEach(async () => {
        thisContext = { toHaveClipboardText }
        thisNotContext = { isNot: true, toHaveClipboardText }
    })

    describe('Browsing context (tab, window, frame)', () => {
        test('sets the clipboard permission on the browser of the context, and reads the clipboard in the context', async () => {
            const contextBrowser = browserFactory()
            const context = browsingContextFactory({ browser: contextBrowser })
            vi.mocked(context.execute).mockResolvedValue('some clipboard text')

            const result = await thisContext.toHaveClipboardText(context, 'some clipboard text', { wait: 0 })

            expect(result.pass).toBe(true)
            expect(contextBrowser.setPermissions).toHaveBeenCalledWith({ name: 'clipboard-read' }, 'granted')
            expect(contextBrowser.execute).not.toHaveBeenCalled()
        })
    })

    describe('Single Browser', () => {
        test('success', async () => {
            vi.mocked(browser.execute).mockResolvedValue('some clipboard text')

            const result = await thisContext.toHaveClipboardText(browser, 'some ClipBoard text', { ignoreCase: true, beforeAssertion, afterAssertion })
            expect(result.pass).toBe(true)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some ClipBoard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some ClipBoard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion },
                result
            })
        })

        test('failure check with message', async () => {
            vi.mocked(browser.execute).mockResolvedValue('actual text')

            const result = await thisContext.toHaveClipboardText(browser, 'expected text')

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect browser to have clipboard text

Expected: "expected text"
Received: "actual text"`
            )
        })

        test('should log warning if setPermissions fails', async () => {
            vi.mocked(browser.execute).mockResolvedValue('text')
            vi.mocked(browser.setPermissions).mockRejectedValueOnce(new Error('unsupported'))

            const result = await thisContext.toHaveClipboardText(browser, 'text', { wait: 0 })

            expect(result.pass).toBe(true)
            expect(browser.setPermissions).toHaveBeenCalledWith({ name: 'clipboard-read' }, 'granted')
        })

        test('should log the setPermissions warning once in total, not on every retry or assertion', async () => {
            // Fresh module, so that no other test has logged the warning already
            vi.resetModules()
            const { toHaveClipboardText: freshToHaveClipboardText } = await import('../../../src/matchers/browser/toHaveClipboardText')
            const context = { toHaveClipboardText: freshToHaveClipboardText }
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
            vi.mocked(browser.execute).mockResolvedValue('actual text')
            vi.mocked(browser.setPermissions).mockRejectedValue(new Error('unsupported'))

            const result = await context.toHaveClipboardText(browser, 'expected text', { wait: 200, interval: 10 })
            await context.toHaveClipboardText(browser, 'expected text', { wait: 0 })

            expect(result.pass).toBe(false)
            expect(vi.mocked(browser.setPermissions).mock.calls.length).toBeGreaterThan(2)
            expect(warn).toHaveBeenCalledExactlyOnceWith("expect-webdriverio: Couldn't set clipboard permissions: Error: unsupported")
        })
        test('success with isNot true', async () => {
            vi.mocked(browser.execute).mockResolvedValue('some clipboard text')

            const result = await thisNotContext.toHaveClipboardText(browser, 'some other clipboard text', { ignoreCase: true, beforeAssertion, afterAssertion })
            expect(result.pass).toBe(false) // success, boolean is inverted later because of `.not`
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some other clipboard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some other clipboard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion },
                result
            })
        })

        test('failure check with message with isNot true', async () => {
            vi.mocked(browser.execute).mockResolvedValue('actual text')

            const result = await thisNotContext.toHaveClipboardText(browser, 'actual text')

            expect(result.pass).toBe(true) // failure, boolean is inverted later because of `.not`
            expect(stripAnsi(result.message())).toEqual(`\
Expect browser not to have clipboard text

Expected [not]: "actual text"
Received      : "actual text"`
            )
        })
    })
    describe('Multi-Remote Browser', () => {
        const chromeBrowser = multiRemoteBrowser.getInstance('chrome')
        const firefoxBrowser = multiRemoteBrowser.getInstance('firefox')

        beforeEach(() => {
            vi.mocked(chromeBrowser!.execute).mockResolvedValue('some clipboard text')
            vi.mocked(firefoxBrowser!.execute).mockResolvedValue('some clipboard text')
        })

        test('success', async () => {

            const result = await thisContext.toHaveClipboardText(multiRemoteBrowser, 'some ClipBoard text', { ignoreCase: true, beforeAssertion, afterAssertion })
            expect(result.pass).toBe(true)
            expect(beforeAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some ClipBoard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion }
            })
            expect(afterAssertion).toHaveBeenCalledWith({
                matcherName: 'toHaveClipboardText',
                expectedValue: 'some ClipBoard text',
                options: { ...DEFAULT_OPTIONS, ignoreCase: true, beforeAssertion, afterAssertion },
                result
            })
        })

        test('failure check with message', async () => {
            vi.mocked(chromeBrowser!.execute).mockResolvedValue('actual text')
            vi.mocked(firefoxBrowser!.execute).mockResolvedValue('actual text')

            const result = await thisContext.toHaveClipboardText(multiRemoteBrowser, 'expected text')

            expect(result.pass).toBe(false)
            expect(stripAnsi(result.message())).toEqual(`\
Expect multi-remote<chrome, firefox> to have clipboard text

- Expected  - 2
+ Received  + 2

  Multi-remote values {
-   "chrome": "expected text",
-   "firefox": "expected text",
+   "chrome": "actual text",
+   "firefox": "actual text",
  }`
            )
        })
    })
})
