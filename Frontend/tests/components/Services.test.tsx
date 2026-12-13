import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Services from "@/components/sections/Services";
import type { ServicesData } from "@/types/content";

vi.mock("@/components/ui/ServiceList", () => ({
  default: () => <div data-testid="service-list" />,
}));

const servicesData: ServicesData = {
  heading: "Our Services",
  intro: "Services that help businesses grow.",
  groups: [
    {
      id: "group-1",
      title: "Web Development",
      description: "Custom web solutions.",
      items: [
        {
          id: "service-1",
          title: "Website Development",
          summary: "Responsive websites for businesses.",
        },
      ],
    },
  ],
};

describe("Services", () => {
  it("renders the section heading, intro, and service list", () => {
    const { container } = render(<Services data={servicesData} />);

    expect(container.querySelector("#services")).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: servicesData.heading }),
    ).toBeInTheDocument();

    expect(screen.getByText(servicesData.intro!)).toBeInTheDocument();

    expect(screen.getByTestId("service-list")).toBeInTheDocument();
  });

  it("returns null when there are no service groups", () => {
    const { container } = render(
      <Services data={{ ...servicesData, groups: [] }} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders when the intro is missing", () => {
    render(<Services data={{ ...servicesData, intro: null }} />);

    expect(
      screen.getByRole("heading", { name: servicesData.heading }),
    ).toBeInTheDocument();
  });
});
