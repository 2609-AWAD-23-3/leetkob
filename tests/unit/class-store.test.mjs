import { createInMemoryStore } from '../../dist/db/index.js';
import { defineClassConformance } from '../support/class-conformance.mjs';

defineClassConformance('fake classes', createInMemoryStore);
