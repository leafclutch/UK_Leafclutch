import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Work from "@/components/sections/Work";
import type { WorkData } from "@/types/content";

vi.mock("@/components/ui/FeaturedWorkList", () => ({
  default: () => <div data-testid="featured-work-list" />,
}));

const workData: WorkData = {
  heading: "Our Work",
  intro: "A selection of projects we've delivered.",
  items: [
    {
      id: "project-1",
      title: "Project One",
      client_need: "A business website",
      work_done: "A custom website",
      technologies: ["Next.js", "TypeScript"],
      images: [],
    },
  ],
};

describe("Work", () => {
  it("renders the section heading, intro, and featured work list", () => {
    const { container } = render(<Work data={workData} />);

    expect(container.querySelector("#work")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: workData.heading }),
    ).toBeInTheDocument();

    expect(screen.getByText(workData.intro!)).toBeInTheDocument();

    expect(screen.getByTestId("featured-work-list")).toBeInTheDocument();
  });

  it("returns null when there are no work items", () => {
    const { container } = render(<Work data={{ ...workData, items: [] }} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders when the intro is missing", () => {
    render(<Work data={{ ...workData, intro: null }} />);

    expect(
      screen.getByRole("heading", { name: workData.heading }),
    ).toBeInTheDocument();
  });
});
