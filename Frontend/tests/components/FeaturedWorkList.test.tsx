import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import FeaturedWorkList from "@/components/ui/FeaturedWorkList";
import type { WorkItem } from "@/types/content";

vi.mock("next/image", () => ({
  default: (props: {
    src: string;
    alt: string;
    fill?: boolean;
    sizes?: string;
    className?: string;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={props.src} alt={props.alt} className={props.className} />
  ),
}));

vi.mock("@/components/ui/Reveal", () => ({
  Reveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const projects: WorkItem[] = [
  {
    id: "project-1",
    title: "Project One",
    client_need: "A modern business website",
    work_done: "We built a responsive website.",
    technologies: ["Next.js", "TypeScript", "Tailwind CSS"],
    result: "Improved online presence.",
    images: [
      {
        id: "image-1",
        url: "/project-one.webp",
        alt: "Project One cover",
        role: "cover",
      },
    ],
  },
  {
    id: "project-2",
    title: "Project Two",
    client_need: "An e-commerce platform",
    work_done: "We built an online store.",
    technologies: ["React", "Node.js"],
    images: [],
  },
];

describe("FeaturedWorkList", () => {
  it("renders all project titles", () => {
    render(<FeaturedWorkList projects={projects} />);

    expect(
      screen.getByRole("button", { name: "Project One" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Project Two" }),
    ).toBeInTheDocument();
  });

  it("renders all projects collapsed initially", () => {
    render(<FeaturedWorkList projects={projects} />);

    expect(screen.getByRole("button", { name: "Project One" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    expect(screen.getByRole("button", { name: "Project Two" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("opens a project and displays its details when clicked", async () => {
    const user = userEvent.setup();

    render(<FeaturedWorkList projects={projects} />);

    const button = screen.getByRole("button", { name: "Project One" });

    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByText("A modern business website")).toBeInTheDocument();
    expect(
      screen.getByText("We built a responsive website."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Next.js, TypeScript, Tailwind CSS"),
    ).toBeInTheDocument();
    expect(screen.getByText("Improved online presence.")).toBeInTheDocument();

    expect(button).toHaveAttribute("aria-controls", "work-project-1");
  });

  it("closes a project when the open project is clicked again", async () => {
    const user = userEvent.setup();

    render(<FeaturedWorkList projects={projects} />);

    const button = screen.getByRole("button", { name: "Project One" });

    await user.click(button);
    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the previously open project when another project is opened", async () => {
    const user = userEvent.setup();

    render(<FeaturedWorkList projects={projects} />);

    const firstButton = screen.getByRole("button", {
      name: "Project One",
    });

    const secondButton = screen.getByRole("button", {
      name: "Project Two",
    });

    await user.click(firstButton);
    await user.click(secondButton);

    expect(firstButton).toHaveAttribute("aria-expanded", "false");
    expect(secondButton).toHaveAttribute("aria-expanded", "true");
  });

  it("renders the cover image when available", () => {
    render(<FeaturedWorkList projects={projects} />);

    const image = screen.getByRole("img", {
      name: "Project One cover",
    });

    expect(image).toHaveAttribute("src", "/project-one.webp");
  });

  it("uses the fallback image when a cover image is unavailable", () => {
    render(<FeaturedWorkList projects={projects} />);

    const image = screen.getByRole("img", {
      name: "Project Image",
    });

    expect(image).toHaveAttribute("src", "/placeholder.webp");
  });

  it("does not render the result field when a project has no result", async () => {
    const user = userEvent.setup();

    render(<FeaturedWorkList projects={projects} />);

    await user.click(screen.getByRole("button", { name: "Project Two" }));

    const projectDetails = document.getElementById("work-project-2");

    expect(projectDetails).not.toBeNull();
    expect(
      within(projectDetails!).queryByText("Result"),
    ).not.toBeInTheDocument();
  });
});
