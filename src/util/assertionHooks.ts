import { DEFAULT_OPTIONS } from '../constants.js'
import type { AfterAssertionHookParams, AssertionHookParams } from '../publicTypes/options.js'

// A matcher given its own options, e.g. `{ wait: 0 }`, has no hooks in them: the hooks that the runner set with
// `setDefaultOptions()` must still run
export const beforeAssertion = (params: AssertionHookParams) =>
    (params.options.beforeAssertion ?? DEFAULT_OPTIONS.beforeAssertion)?.(params)

export const afterAssertion = (params: AfterAssertionHookParams) =>
    (params.options.afterAssertion ?? DEFAULT_OPTIONS.afterAssertion)?.(params)
