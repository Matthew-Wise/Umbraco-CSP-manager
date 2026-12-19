// Wires up the Ticket Checkout block (Views/Partials/blockgrid/Components/ticketCheckout.cshtml).
// Loaded from the site itself, so 'self' on script-src covers it; Stripe.js itself needs js.stripe.com.
(function () {
	"use strict";

	document.querySelectorAll("[data-checkout]").forEach(function (form) {
		var status = form.querySelector("[data-checkout-status]");
		var submit = form.querySelector("[data-checkout-submit]");
		var cardHost = form.querySelector("[data-checkout-card]");
		var key = form.getAttribute("data-publishable-key");

		function show(message, state) {
			status.textContent = message;
			if (state) {
				status.setAttribute("data-state", state);
			} else {
				status.removeAttribute("data-state");
			}
		}

		if (typeof window.Stripe !== "function") {
			submit.disabled = true;
			show("Stripe.js did not load. If the browser console shows a Content Security Policy violation, add js.stripe.com to script-src for this page.", "error");
			return;
		}

		if (!key) {
			submit.disabled = true;
			show("Stripe.js loaded. Add a Stripe test publishable key to this block to show the card form.");
			return;
		}

		var stripe = window.Stripe(key);
		var card = stripe.elements().create("card");
		card.mount(cardHost);
		show("Use the Stripe test card 4242 4242 4242 4242 with any future date and CVC.");

		form.addEventListener("submit", function (event) {
			event.preventDefault();
			submit.disabled = true;
			show("Contacting Stripe…");

			var name = form.querySelector("input[name=name]").value;
			stripe.createToken(card, { name: name }).then(function (result) {
				submit.disabled = false;
				if (result.error) {
					show(result.error.message, "error");
				} else {
					show("Test payment token " + result.token.id + " created. No card was charged.");
				}
			});
		});
	});
})();
