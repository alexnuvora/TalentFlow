import { createRoot } from 'react-dom/client';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
  Link,
} from 'react-router-dom';
import { useEffect } from 'react';
import '../../src/base.css';
import LegacyRouteStyles from '../../src/components/LegacyRouteStyles';
import { Layout } from '../../src/components/Layout';
import { ToastProvider, useToast } from '../../src/components/Ui';
import { WorkspaceAccessContext } from '../../src/lib/access';
import PartnerCandidateWorkspace from '../../src/pages/PartnerCandidateWorkspace';
import PartnerOperations from '../../src/pages/PartnerOperations';
import PartnerClients from '../../src/pages/PartnerClients';
import PartnerApplications from '../../src/pages/PartnerApplications';
import PartnerCalendar from '../../src/pages/PartnerCalendar';
import PartnerCandidateQualification from '../../src/pages/PartnerCandidateQualification';
import './preview.css';

const root = '/dashboard/partner';
const stops = [
  ['Candidate workspace', '/candidates/ca1'],
  ['New applications', '/applications'],
  ['Work queue', '/tasks'],
  ['Vacancy priorities', '/vacancies'],
  ['Waiting for review', '/candidates/ca2'],
  ['Approved candidate', '/candidates/ca3'],
  ['Earnings', '/earnings'],
  ['Today', ''],
];
const access = {
  loading: false,
  error: '',
  role: 'partner',
  companyId: 'sample',
  partnerActive: true,
  partnerStatus: 'active',
  partnerSpecialism: 'hybrid',
  partnerCanDevelopClients: true,
  partnerCanSourceCandidates: true,
  partnerCanProspect: true,
  partnerCanCloseClients: true,
  canAccessCandidateData: true,
  candidateProcessingActive: true,
  candidateDataApproved: true,
  refresh: async () => {},
} as any;
function Preview() {
  const go = useNavigate(),
    location = useLocation(),
    toast = useToast();
  useEffect(() => {
    (window as any).previewNavigate = go;
  }, [go]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  function contain(event: React.MouseEvent) {
    const el = (event.target as HTMLElement).closest(
      'a,input[type=file],button',
    );
    if (!el) return;
    const url = el.getAttribute('href');
    if (
      url?.startsWith('/dashboard/partner') &&
      !event.ctrlKey &&
      !event.metaKey
    )
      return;
    if (
      url ||
      el.matches('input[type=file]') ||
      el.textContent?.trim() === 'Sign out'
    ) {
      event.preventDefault();
      event.stopPropagation();
      toast('External actions and uploads are disabled in this preview.');
    }
  }
  return (
    <div
      className="demo-scope"
      onClickCapture={contain}
      onClick={(event) => {
        const url = (event.target as HTMLElement)
          .closest('a')
          ?.getAttribute('href');
        if (!event.defaultPrevented && url?.startsWith('/dashboard/partner')) {
          event.preventDefault();
          go(url);
        }
      }}
    >
      <div className="demo-bar">
        <strong>
          Preview <span>· Sample data only</span>
        </strong>
        <select
          aria-label="Preview screen"
          value={
            stops.find((x) => root + x[1] === location.pathname)?.[1] ?? 'other'
          }
          onChange={(e) => go(root + e.target.value)}
        >
          <option value="other" disabled>
            Jump to a screen
          </option>
          {stops.map(([label, path]) => (
            <option value={path} key={path}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => window.location.reload()}>
          Reset
        </button>
      </div>
      <Layout>
        <Routes>
          <Route path={root}>
            <Route index element={<PartnerClients />} />
            {(['clients', 'tasks', 'candidates'] as const).map((view) => (
              <Route
                path={view}
                key={view}
                element={<PartnerClients key={view} defaultView={view} />}
              />
            ))}
            <Route
              path="candidates/:id"
              element={<PartnerCandidateWorkspace />}
            />
            <Route
              path="candidates/:id/qualification"
              element={<PartnerCandidateQualification />}
            />
            <Route path="applications" element={<PartnerApplications />} />
            <Route path="calendar" element={<PartnerCalendar />} />
            {(
              [
                'vacancies',
                'pipeline',
                'handoffs',
                'earnings',
                'resources',
              ] as const
            ).map((section) => (
              <Route
                path={section}
                key={section}
                element={<PartnerOperations key={section} section={section} />}
              />
            ))}
          </Route>
          <Route
            path="*"
            element={
              <div className="page">
                <h2>This section needs the signed-in ATS</h2>
                <p>
                  In the preview, try logging a callback, reviewing applications
                  or checking your commission.
                </p>
                <Link className="btn" to={root + '/candidates/ca1'}>
                  Return to the candidate
                </Link>
              </div>
            }
          />
        </Routes>
      </Layout>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <LegacyRouteStyles>
    <ToastProvider>
      <WorkspaceAccessContext.Provider value={access}>
        <MemoryRouter initialEntries={[root + stops[0][1]]}>
          <Preview />
        </MemoryRouter>
      </WorkspaceAccessContext.Provider>
    </ToastProvider>
  </LegacyRouteStyles>,
);
