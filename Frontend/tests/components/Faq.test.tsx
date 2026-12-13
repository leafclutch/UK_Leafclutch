
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Faq from "@/components/sections/Faq";
import FaqList from "@/components/ui/FaqList";
import type { FaqsData } from "@/types/content";

const faqData: FaqsData = {
  heading: "Frequently asked questions",
  intro: "Some introductory text",
  items: [
    {
      id: "faq-1",
      question: "What services do you offer?",
      answer: "We offer web development services.",
    },
    {
      id: "faq-2",
      question: "How can I contact you?",
      answer: "You can contact us through our contact form.",
    },
  ],
};

describe("Faq", () => {
  it("renders the section heading and FAQ questions", () => {
    render(<Faq data={faqData} />);

    expect(
      screen.getByRole("region", { name: "Frequently asked questions" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: faqData.heading }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "What services do you offer?" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "How can I contact you?" }),
    ).toBeInTheDocument();
  });

  it("returns null when there are no FAQ items", () => {
    const { container } = render(
      <Faq data={{ ...faqData, items: [] }} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe("FaqList", () => {
  it("renders all questions as collapsed initially", () => {
    render(<FaqList faqItems={faqData.items} />);

    expect(
      screen.getByRole("button", {
        name: "What services do you offer?",
      }),
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: "How can I contact you?",
      }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("opens an answer when its question is clicked", async () => {
    const user = userEvent.setup();

    render(<FaqList faqItems={faqData.items} />);

    const question = screen.getByRole("button", {
      name: "What services do you offer?",
    });

    await user.click(question);

    expect(question).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByText("We offer web development services."),
    ).toBeInTheDocument();

    expect(
      document.getElementById("faq-answer-faq-1"),
    ).toHaveAttribute("aria-hidden", "false");
  });

  it("closes an answer when its open question is clicked again", async () => {
    const user = userEvent.setup();

    render(<FaqList faqItems={faqData.items} />);

    const question = screen.getByRole("button", {
      name: "What services do you offer?",
    });

    await user.click(question);
    await user.click(question);

    expect(question).toHaveAttribute("aria-expanded", "false");

    expect(
      document.getElementById("faq-answer-faq-1"),
    ).toHaveAttribute("aria-hidden", "true");
  });

  it("closes the previously open answer when another question is clicked", async () => {
    const user = userEvent.setup();

    render(<FaqList faqItems={faqData.items} />);

    const firstQuestion = screen.getByRole("button", {
      name: "What services do you offer?",
    });

    const secondQuestion = screen.getByRole("button", {
      name: "How can I contact you?",
    });

    await user.click(firstQuestion);
    await user.click(secondQuestion);

    expect(firstQuestion).toHaveAttribute("aria-expanded", "false");
    expect(secondQuestion).toHaveAttribute("aria-expanded", "true");

    expect(
      document.getElementById("faq-answer-faq-1"),
    ).toHaveAttribute("aria-hidden", "true");

    expect(
      document.getElementById("faq-answer-faq-2"),
    ).toHaveAttribute("aria-hidden", "false");
  });

  it("associates each question button with its answer region", () => {
    render(<FaqList faqItems={faqData.items} />);

    const question = screen.getByRole("button", {
      name: "What services do you offer?",
    });

    const answer = document.getElementById("faq-answer-faq-1");

    expect(question).toHaveAttribute("id", "faq-question-faq-1");
    expect(question).toHaveAttribute("aria-controls", "faq-answer-faq-1");

    expect(answer).toHaveAttribute("role", "region");
    expect(answer).toHaveAttribute(
      "aria-labelledby",
      "faq-question-faq-1",
    );
    expect(answer).toHaveAttribute("aria-hidden", "true");
  });
});
