import { $ } from '@wdio/globals'
import { getDefaultOptions, setDefaultOptions } from 'expect-webdriverio'

describe('Global Options', () => {
    const defaultWait = getDefaultOptions().wait

    before(() => {
        setDefaultOptions({ wait: 1 })
    })

    it('should set global wait option', () => {
        expect(getDefaultOptions().wait).toBe(1)
        expect(getDefaultOptions().wait).not.toBe(defaultWait)
        expect(defaultWait).toBe(10000)
    })

    it('should allow setting and using global wait option', async () => {
        const start = Date.now()

        // Should fail immediately (wait: 1ms)
        await expect(expect($('non-existent-element-' + Date.now())).toBeDisplayed()).rejects.toThrow()
        const duration = Date.now() - start

        // Ensure failure was fast (< 500ms) compared to default timeout
        expect(duration).toBeLessThan(500)
    })

    it('should run the global hooks for a matcher given its own options', async () => {
        const { beforeAssertion, afterAssertion } = getDefaultOptions()
        const hooks: string[] = []
        setDefaultOptions({
            beforeAssertion: async (params) => { hooks.push(`before ${params.matcherName}`); await beforeAssertion?.(params) },
            afterAssertion: async (params) => { hooks.push(`after ${params.matcherName}`); await afterAssertion?.(params) },
        })

        try {
            await expect($('body')).toExist({ wait: 0 })
        } finally {
            setDefaultOptions({ beforeAssertion, afterAssertion })
        }

        expect(hooks).toEqual(['before toExist', 'after toExist'])
    })

    after(() => {
        setDefaultOptions({ wait: defaultWait })
    })
})
