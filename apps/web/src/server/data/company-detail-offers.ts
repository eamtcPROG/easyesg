import 'server-only';
import type { CountryLegalForms, Organization } from '@easyesg/contracts';
import { getMessages } from 'next-intl/server';
import { legalFormOptions } from '@/features/entities/tools/legal-forms';
import type { CompanyDetailOffers } from '@/features/reports/creation/tools/company-details';
import { API_OUTCOME } from '@/lib/api-outcome';
import { api } from '../api/api-client';
import { readActivitySuggestions } from './entities';

/**
 * The offers, read **only where a company lacks something** and after the companies, whose answer says whether one does:
 * most openings of S-39 ask for none of this, and reading it beside them would make every one of those pay for it.
 *
 * **A failed read offers less and fails nothing**: the details are optional, and the report is what the reader came for.
 */
export async function readCompanyDetailOffers(): Promise<CompanyDetailOffers> {
  const [organization, vocabulary, suggestions, messages] = await Promise.all([
    api.get<Organization>('/organization'),
    api.getList<CountryLegalForms>('/organizations/legal-forms'),
    readActivitySuggestions(),
    getMessages(),
  ]);

  return {
    legalForms: legalFormOptions({
      vocabulary: vocabulary.status === API_OUTCOME.Ok ? vocabulary.value.items : [],
      countryCode: organization.status === API_OUTCOME.Ok ? organization.value.countryCode : null,
      labels: messages.vocabulary.legalForms,
    }),
    suggestions,
  };
}
