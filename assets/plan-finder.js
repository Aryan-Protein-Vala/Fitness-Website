(() => {
  const finder = document.querySelector(".plan-finder");
  const trigger = document.querySelector(".finder-trigger");
  if (!finder?.showModal || !trigger) return;

  const goal = finder.querySelector('[data-finder="goal"]');
  const priority = finder.querySelector('[data-finder="priority"]');
  const result = finder.querySelector(".finder-result");
  const heading = result.querySelector("h4");
  const link = result.querySelector(".finder-link");
  const reset = finder.querySelector(".finder-reset");
  const plans = {
    "fat-loss": ["Fat Loss", "Keep lifting while getting leaner. Pick a three-, four- or six-day split and use your weekly check-in to decide when to adjust food or activity."],
    "body-recomp": ["Body Recomp", "Work on both goals in one block. Start with as few as two gym days and compare your lifts, waist and weight at your weekly check-in."],
    "muscle-gain": ["Muscle Gain", "Make adding size the priority. Pair progressive lifts with a small calorie surplus and use your weight trend to decide when to eat more."],
  };

  trigger.addEventListener("click", () => {
    trigger.focus({ preventScroll: true });
    finder.showModal();
  });

  finder.addEventListener("click", (event) => {
    const choice = event.target.closest("button[data-plan]");
    if (!choice) return;
    const plan = choice.dataset.plan;
    goal.hidden = true;
    reset.hidden = false;
    if (plan === "both") {
      priority.hidden = false;
      priority.querySelector("button").focus();
      return;
    }
    priority.hidden = true;
    const [label, reason] = plans[plan];
    heading.textContent = label;
    result.querySelector(".finder-reason").textContent = reason;
    link.href = `#${plan}`;
    result.hidden = false;
    heading.focus();
  });

  reset.addEventListener("click", () => {
    priority.hidden = true;
    result.hidden = true;
    reset.hidden = true;
    goal.hidden = false;
    goal.querySelector("button").focus();
  });

  link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    finder.close();
  });

  trigger.hidden = false;
})();
