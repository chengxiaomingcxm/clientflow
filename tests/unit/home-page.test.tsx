import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Home from "@/app/page";

describe("landing page", () => {
  it("renders the product name as the page heading", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ClientFlow");
  });

  it("describes the complete V1.0 workflow", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      /everything you need from client to dashboard/i,
    );
    expect(screen.getByText(/isolated per account in postgresql/i)).toBeInTheDocument();
  });

  it("offers routes into authentication and the interactive demo", () => {
    render(<Home />);

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("link", { name: "Try live demo" })).toHaveAttribute("href", "/demo");
  });

  it("lists the V1.5 feature highlights including AI intake", () => {
    render(<Home />);

    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByText(/ai brief-to-project intake/i)).toBeInTheDocument();
    expect(screen.getByText(/owner-only policies on every table/i)).toBeInTheDocument();
  });
});
