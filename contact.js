const sent = document.getElementById("sent");

// Without JavaScript the form still posts to Formspree and shows its thank-you page.
document.getElementById("contact").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  sent.textContent = "Sending…";
  try {
    const reply = await fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    if (!reply.ok) throw new Error(`Formspree replied ${reply.status}`);
    form.reset();
    sent.textContent = "Message sent. Thank you!";
  } catch {
    sent.textContent = "Your message wasn't sent. Please try again.";
  } finally {
    button.disabled = false;
  }
};
