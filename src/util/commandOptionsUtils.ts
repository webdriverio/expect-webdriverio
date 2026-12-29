import { DEFAULT_OPTIONS } from '../constants.js'
import type { DefaultOptions } from '../publicTypes/options.js'

export const isDefinedPlainObject = (obj: unknown): obj is object => {
    if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
        return true
    }
    return false
}

/**
 * The options of the call, with the default value (`setDefaultOptions()`) of each option that the call does not give or
 * gives as `undefined`, e.g. `{ wait: 0 }` keeps the default `interval` and assertion hooks. Read the default values at
 * each call: `setDefaultOptions()` changes them.
 */
export const withDefaultOptions = <Options extends DefaultOptions>(
    options: Options | undefined,
    defaults: Required<DefaultOptions> = DEFAULT_OPTIONS
): Options => {
    const given = Object.fromEntries(Object.entries(options ?? {}).filter(([, value]) => value !== undefined))
    return { ...defaults, ...given } as Options
}
