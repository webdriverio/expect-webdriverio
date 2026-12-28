import { describe, it, expect, afterEach } from 'vitest'
import { isDefinedPlainObject, withDefaultOptions } from '../../src/util/commandOptionsUtils.js'
import { DEFAULT_OPTIONS, DEFAULT_OPTIONS_TO_BE_DISPLAYED } from '../../src/constants.js'
import { setDefaultOptions } from '../../src/index.js'
import type { ToBeDisplayedOptions } from '../../src/publicTypes/options.js'

describe('Command Options Utility Functions', () => {

    it('should return true for defined objects', () => {
        expect(isDefinedPlainObject({})).toBe(true)
        expect(isDefinedPlainObject({ a: 1 })).toBe(true)
    })

    it('should return false for non-objects', () => {
        expect(isDefinedPlainObject(null)).toBe(false)
        expect(isDefinedPlainObject(undefined)).toBe(false)
        expect(isDefinedPlainObject(123)).toBe(false)
        expect(isDefinedPlainObject('string')).toBe(false)
        expect(isDefinedPlainObject(true)).toBe(false)
    })

    it('should return false for arrays', () => {
        expect(isDefinedPlainObject([])).toBe(false)
        expect(isDefinedPlainObject([1, 2, 3])).toBe(false)
    })

    describe(withDefaultOptions, () => {
        const defaultOptions = { ...DEFAULT_OPTIONS }
        afterEach(() => {
            setDefaultOptions(defaultOptions)
        })

        it('gives the default options when the call gives none', () => {
            expect(withDefaultOptions(undefined)).toEqual(DEFAULT_OPTIONS)
            expect(withDefaultOptions({})).toEqual(DEFAULT_OPTIONS)
        })

        it('keeps the default of each option that the call does not give', () => {
            const beforeAssertion = async () => {}

            expect(withDefaultOptions({ wait: 0, ignoreCase: true, beforeAssertion })).toEqual({
                ...DEFAULT_OPTIONS,
                wait: 0,
                ignoreCase: true,
                beforeAssertion,
            })
        })

        it('keeps the default of an option that the call gives as undefined', () => {
            expect(withDefaultOptions({ wait: undefined, beforeAssertion: undefined })).toEqual(DEFAULT_OPTIONS)
        })

        it('reads the default options that setDefaultOptions() set after the import', () => {
            const afterAssertion = async () => {}
            setDefaultOptions({ interval: 7, afterAssertion })

            expect(withDefaultOptions({ wait: 0 })).toEqual({ ...DEFAULT_OPTIONS, wait: 0, interval: 7, afterAssertion })
        })

        it('uses the defaults that it is given, e.g. the toBeDisplayed defaults', () => {
            const options: ToBeDisplayedOptions = { withinViewport: true }

            expect(withDefaultOptions(options, DEFAULT_OPTIONS_TO_BE_DISPLAYED)).toEqual({
                ...DEFAULT_OPTIONS_TO_BE_DISPLAYED,
                withinViewport: true,
            })
        })

        it('does not change the options of the call or the defaults', () => {
            const options = { wait: 0 }
            const defaults = { ...DEFAULT_OPTIONS }

            withDefaultOptions(options)

            expect(options).toEqual({ wait: 0 })
            expect(DEFAULT_OPTIONS).toEqual(defaults)
        })
    })
})
