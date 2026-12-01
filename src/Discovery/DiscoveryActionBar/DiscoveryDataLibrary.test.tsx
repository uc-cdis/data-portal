import React from 'react';
import {
  render, fireEvent, waitFor, screen,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import DiscoveryDataLibrary from './DiscoveryDataLibrary';
import { fetchWithCreds } from '../../actions';

jest.mock('../../actions', () => ({ fetchWithCreds: jest.fn() }));
jest.mock('../../localconf', () => ({ userDataLibraryUrl: '/library' }));

const mockFetchWithCreds = fetchWithCreds as jest.Mock;

const config: any = {
  features: {
    exportToDataLibrary: {
      enabled: true,
      dataObjectFieldName: 'objects',
      datesetIdFieldName: 'study_id',
      dataObjectIdField: 'guid',
    },
  },
};

const study1 = { study_id: 'S1', objects: [{ guid: 'g1' }, { guid: 'g2' }] };
const study2 = { study_id: 'S2', objects: [{ guid: 'g3' }] };

const NEW_LIST_ID = 'new-list-id';

// Simulates the data library service: GET returns the user's lists,
// PUT creates a list (assigning it an id), PATCH appends to a list.
const mockDataLibraryService = () => {
  const lists: Record<string, { name: string }> = { 'existing-list-id': { name: 'Existing' } };
  mockFetchWithCreds.mockImplementation(({ method, body }) => {
    if (method === 'PUT') {
      const { name } = JSON.parse(body).lists[0];
      lists[NEW_LIST_ID] = { name };
      return Promise.resolve({ status: 201, data: { lists: { [NEW_LIST_ID]: { name } } } });
    }
    if (method === 'PATCH') {
      return Promise.resolve({ status: 200, data: {} });
    }
    return Promise.resolve({ status: 200, data: { lists: { ...lists } } });
  });
};

const writeRequests = () => mockFetchWithCreds.mock.calls
  .map(([request]) => request)
  .filter((request) => request.method);

const getRequestCount = () => mockFetchWithCreds.mock.calls
  .filter(([request]) => !request.method).length;

const renderDataLibrary = (selectedResources: any[]) => {
  const buildProps = (resources: any[]) => ({
    config,
    user: { username: 'user' } as any,
    discovery: { selectedResources: resources },
    healIDPLoginNeeded: [],
  });
  const result = render(<DiscoveryDataLibrary {...buildProps(selectedResources)} />);
  return {
    ...result,
    setSelectedResources: (resources: any[]) => result.rerender(
      <DiscoveryDataLibrary {...buildProps(resources)} />,
    ),
  };
};

const openCombobox = () => fireEvent.click(screen.getByLabelText('Select an option or create new'));

const createList = (name: string) => {
  openCombobox();
  const input = screen.getByLabelText('Search or create new item');
  fireEvent.change(input, { target: { value: name } });
  fireEvent.keyDown(input, { key: 'Enter' });
};

const clickSave = () => fireEvent.click(screen.getByText('Save to List'));

describe('DiscoveryDataLibrary', () => {
  beforeEach(() => {
    mockFetchWithCreds.mockReset();
    mockDataLibraryService();
  });

  it('saves the data objects of all selected studies to an existing list', async () => {
    renderDataLibrary([study1, study2]);
    await waitFor(() => expect(getRequestCount()).toBe(1));

    openCombobox();
    fireEvent.click(await screen.findByText('Existing'));
    clickSave();

    await waitFor(() => expect(writeRequests()).toHaveLength(1));
    const [request] = writeRequests();
    expect(request.method).toBe('PATCH');
    expect(request.path).toBe('/library/lists/existing-list-id');
    expect(JSON.parse(request.body)).toEqual({
      g1: { dataset_guid: 'S1', guid: 'g1' },
      g2: { dataset_guid: 'S1', guid: 'g2' },
      g3: { dataset_guid: 'S2', guid: 'g3' },
    });
  });

  it('appends to a newly created list on subsequent saves instead of replacing it', async () => {
    const { setSelectedResources } = renderDataLibrary([study1]);
    await waitFor(() => expect(getRequestCount()).toBe(1));

    createList('My List');
    clickSave();

    await waitFor(() => expect(writeRequests()).toHaveLength(1));
    const [createRequest] = writeRequests();
    expect(createRequest.method).toBe('PUT');
    expect(createRequest.path).toBe('/library/lists');
    expect(JSON.parse(createRequest.body)).toEqual({
      lists: [{ name: 'My List', items: { g1: { dataset_guid: 'S1', guid: 'g1' }, g2: { dataset_guid: 'S1', guid: 'g2' } } }],
    });

    // lists are refreshed after creation and the new list remains selected
    await waitFor(() => expect(getRequestCount()).toBe(2));
    await waitFor(() => expect(screen.getByText('Save to List').closest('button')).not.toBeDisabled());
    expect(screen.getByLabelText('Select an option or create new').textContent).toContain('My List');

    setSelectedResources([study2]);
    clickSave();

    await waitFor(() => expect(writeRequests()).toHaveLength(2));
    const appendRequest = writeRequests()[1];
    expect(appendRequest.method).toBe('PATCH');
    expect(appendRequest.path).toBe(`/library/lists/${NEW_LIST_ID}`);
    expect(JSON.parse(appendRequest.body)).toEqual({ g3: { dataset_guid: 'S2', guid: 'g3' } });
  });

  it('selects an existing list instead of re-creating it when its name is entered', async () => {
    renderDataLibrary([study2]);
    await waitFor(() => expect(getRequestCount()).toBe(1));

    createList('Existing');
    clickSave();

    await waitFor(() => expect(writeRequests()).toHaveLength(1));
    const [request] = writeRequests();
    expect(request.method).toBe('PATCH');
    expect(request.path).toBe('/library/lists/existing-list-id');
  });
});
