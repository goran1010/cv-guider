import { Navigate, type RouteObject } from "react-router";
import { AppLayout } from "./components/layout/AppLayout.tsx";
import { CvPage } from "./components/CvPage/CvPage.tsx";
import { CvsPage } from "./components/CvsPage/CvsPage.tsx";
import { ErrorPage } from "./components/layout/ErrorPage.tsx";
import { ExampleCvPage } from "./components/examples/ExampleCvPage.tsx";
import { loadExampleCv } from "./components/examples/utils/loadExampleCv.ts";
import { GuidancePage } from "./components/GuidancePage/GuidancePage.tsx";
import { HomePage } from "./components/HomePage/HomePage.tsx";
import { ImportPage } from "./components/ImportPage/ImportPage.tsx";
import { NewCvPage } from "./components/NewCvPage/NewCvPage.tsx";
import { NotFoundPage } from "./components/layout/NotFoundPage.tsx";
import { PrivacyPage } from "./components/PrivacyPage/PrivacyPage.tsx";
import { ProfilePage } from "./components/ProfilePage/ProfilePage.tsx";
import { SettingsPage } from "./components/SettingsPage/SettingsPage.tsx";

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "profile", element: <Navigate to="/profile/basics" replace /> },
      { path: "profile/import", element: <ImportPage /> },
      { path: "profile/:section", element: <ProfilePage /> },
      { path: "cvs", element: <CvsPage /> },
      { path: "cvs/new", element: <NewCvPage /> },
      { path: "cvs/:draftId", element: <CvPage /> },
      {
        path: "cvs/examples/:persona",
        element: <ExampleCvPage />,
        loader: loadExampleCv,
        hydrateFallbackElement: <p>Loading the example…</p>,
      },
      { path: "guidance", element: <GuidancePage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      // addresses the site has had before
      { path: "ai", element: <Navigate to="/settings#ai" replace /> },
      { path: "data", element: <Navigate to="/settings#backup" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
