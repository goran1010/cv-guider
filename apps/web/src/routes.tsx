import { Navigate, type RouteObject } from "react-router";
import { AppLayout } from "./layout/AppLayout.tsx";
import { AiPage } from "./pages/ai/AiPage.tsx";
import { CvPage } from "./pages/cv/CvPage.tsx";
import { CvsPage } from "./pages/CvsPage.tsx";
import { DataPage } from "./pages/DataPage.tsx";
import { ErrorPage } from "./pages/ErrorPage.tsx";
import { GuidancePage } from "./pages/guidance/GuidancePage.tsx";
import { HomePage } from "./pages/HomePage.tsx";
import { NewCvPage } from "./pages/NewCvPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { ProfilePage } from "./pages/profile/ProfilePage.tsx";

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "profile", element: <Navigate to="/profile/basics" replace /> },
      { path: "profile/:section", element: <ProfilePage /> },
      { path: "cvs", element: <CvsPage /> },
      { path: "cvs/new", element: <NewCvPage /> },
      { path: "cvs/:draftId", element: <CvPage /> },
      { path: "guidance", element: <GuidancePage /> },
      { path: "ai", element: <AiPage /> },
      { path: "data", element: <DataPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
