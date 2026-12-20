import { Navigate, type RouteObject } from "react-router";
import { AppLayout } from "./layout/AppLayout.tsx";
import { CvPage } from "./pages/cv/CvPage.tsx";
import { CvsPage } from "./pages/CvsPage.tsx";
import { ErrorPage } from "./pages/ErrorPage.tsx";
import { ExampleCvPage } from "./pages/examples/ExampleCvPage.tsx";
import { loadExampleCv } from "./pages/examples/load-example-cv.ts";
import { GuidancePage } from "./pages/guidance/GuidancePage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { ImportPage } from "./pages/import/ImportPage.tsx";
import { NewCvPage } from "./pages/NewCvPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { ProfilePage } from "./pages/profile/ProfilePage.tsx";
import { SettingsPage } from "./pages/settings/SettingsPage.tsx";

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
      // addresses the site has had before
      { path: "ai", element: <Navigate to="/settings#ai" replace /> },
      { path: "data", element: <Navigate to="/settings#backup" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
