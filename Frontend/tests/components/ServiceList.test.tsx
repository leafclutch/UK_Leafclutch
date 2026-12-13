import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import ServiceList from "@/components/ui/ServiceList";
import type { ServicesData } from "@/types/content";

vi.mock("@/lib/gsap", () => ({
  gsap: {
    matchMedia: vi.fn(() => ({
      add: vi.fn(),
      revert: vi.fn(),
    })),
  },
  useGSAP: vi.fn(),
}));

const groups: ServicesData["groups"] = [
  {
    id: "group-1",
    title: "Web Development",
    description: "Custom websites and web applications.",
    items: [
      {
        id: "service-1",
        title: "Website Development",
        summary: "Responsive websites for businesses.",
      },
      {
        id: "service-2",
        title: "Web Applications",
        summary: "Interactive applications tailored to your needs.",
      },
    ],
  },
  {
    id: "group-2",
    title: "Digital Marketing",
    description: "Strategies to grow your online presence.",
    items: [
      {
        id: "service-3",
        title: "Search Engine Optimization",
        summary: "Improve your search visibility.",
      },
    ],
  },
];

describe("ServiceList", () => {
  it("renders the service groups", () => {
    render(<ServiceList groups={groups} />);

    expect(
      screen.getByRole("list", { name: "Our services" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Web Development" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Digital Marketing" }),
    ).toBeInTheDocument();
  });

  it("numbers service groups in their displayed order", () => {
    render(<ServiceList groups={groups} />);

    const list = screen.getByRole("list", { name: "Our services" });

    expect(within(list).getByText("01")).toBeInTheDocument();
    expect(within(list).getByText("02")).toBeInTheDocument();
  });

  it("renders group descriptions", () => {
    render(<ServiceList groups={groups} />);

    expect(
      screen.getByText("Custom websites and web applications."),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Strategies to grow your online presence."),
    ).toBeInTheDocument();
  });

  it("renders service titles and summaries", () => {
    render(<ServiceList groups={groups} />);

    expect(
      screen.getByRole("heading", { name: "Website Development" }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Responsive websites for businesses."),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Web Applications" }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Interactive applications tailored to your needs."),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", {
        name: "Search Engine Optimization",
      }),
    ).toBeInTheDocument();
  });

  it("does not render group descriptions when they are missing", () => {
    const groupsWithoutDescription = [
      {
        ...groups[0],
        description: null,
      },
    ];

    render(<ServiceList groups={groupsWithoutDescription} />);

    expect(
      screen.queryByText("Custom websites and web applications."),
    ).not.toBeInTheDocument();
  });

  it("does not render service summaries when they are empty", () => {
    const groupsWithoutSummary = [
      {
        ...groups[0],
        items: [
          {
            ...groups[0].items[0],
            summary: "",
          },
        ],
      },
    ];

    render(<ServiceList groups={groupsWithoutSummary} />);

    expect(
      screen.getByRole("heading", { name: "Website Development" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByText("Responsive websites for businesses."),
    ).not.toBeInTheDocument();
  });

  it("renders groups with no service items", () => {
    const groupsWithoutItems = [
      {
        ...groups[0],
        items: [],
      },
    ];

    render(<ServiceList groups={groupsWithoutItems} />);

    expect(
      screen.getByRole("heading", { name: "Web Development" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("list", { name: "Web Development services" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Website Development" }),
    ).not.toBeInTheDocument();
  });
});
