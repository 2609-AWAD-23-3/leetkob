import { createInMemoryStore } from '../../dist/db/index.js';
import { defineMarkConformance } from '../support/mark-conformance.mjs';

defineMarkConformance('fake marks', createInMemoryStore);
