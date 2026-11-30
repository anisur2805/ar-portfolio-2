jQuery(document).ready(function($) {
    const $form = $('#contact-form');
    const $submitBtn = $form.find('button[type="submit"]');
    const originalBtnText = $submitBtn.text();

    // Used by the server-side time trap: no human can type a message within
    // seconds of the page appearing, but scripted browsers can.
    let pageLoadedAt = Date.now();

    $form.on('submit', function(e) {
        e.preventDefault();

        // Basic validation
		const name = $('#contact-name').val().trim();
		const email = $('#contact-email').val().trim();
		const message = $('#contact-message').val().trim();

		const $subjectField = $('#contact-subject');
		const $phoneField   = $('#contact-phone');
		const $hpField      = $('#contact-website'); // honeypot (hidden from humans)

		const subject = $subjectField.length ? $subjectField.val().trim() : '';
		const phone   = $phoneField.length ? $phoneField.val().trim() : '';
		const website = $hpField.length ? $hpField.val().trim() : '';

        if (!name || !email || !message) {
            alert('Please fill in all fields.');
            return;
        }

        $submitBtn.prop('disabled', true).text('Sending...');

        const sendRequest = function(recaptchaToken) {
            $.ajax({
                url: anisur_ajax.ajax_url,
                type: 'POST',
                data: {
                    action: 'send_contact_email',
                    nonce: anisur_ajax.nonce,
                    name: name,
                    email: email,
                    message: message,
                    subject: subject,
                    phone: phone,
                    website: website,
                    recaptcha_token: recaptchaToken || '',
                    elapsed: Math.round((Date.now() - pageLoadedAt) / 1000)
                },
                success: function(response) {
                    if (response.success) {
                        // Analytics: a real person completed the form.
                        if (window.umami && typeof window.umami.track === 'function') {
                            window.umami.track('Contact Submitted');
                        }
                        // Keep the form usable: show a banner above it and
                        // reset the fields, rather than replacing the form
                        // with a dead message. A visitor may want to send a
                        // second enquiry without reloading the page.
                        $form[0].reset();
                        $submitBtn.prop('disabled', false).text(originalBtnText);

                        $('.contact-success').remove();

                        const $banner = $('<p class="contact-success" role="status"></p>').text(
                            'Thank you — your message has been sent. I usually reply within one business day.'
                        );

                        $form.before($banner);

                        window.setTimeout(function () {
                            $banner.fadeOut(300, function () {
                                $(this).remove();
                            });
                        }, 9000);

                        // Restart the time trap so an immediate follow-up is
                        // not mistaken for an instant bot submission.
                        pageLoadedAt = Date.now();
                    } else {
                        if (window.umami && typeof window.umami.track === 'function') {
                            window.umami.track('Contact Failed', { reason: 'rejected' });
                        }
                        alert(response.data.message || 'Something went wrong. Please try again.');
                        $submitBtn.prop('disabled', false).text(originalBtnText);
                    }
                },
                error: function() {
                    if (window.umami && typeof window.umami.track === 'function') {
                        window.umami.track('Contact Failed', { reason: 'server' });
                    }
                    alert('Server error. Please try again later.');
                    $submitBtn.prop('disabled', false).text(originalBtnText);
                }
            });
        };

        // If reCAPTCHA v3 is configured, request a token before sending.
        if (typeof anisur_ajax !== 'undefined'
            && anisur_ajax.recaptcha_site_key
            && typeof grecaptcha !== 'undefined') {

            grecaptcha.ready(function() {
                grecaptcha.execute(anisur_ajax.recaptcha_site_key, { action: 'contact' })
                    .then(function(token) {
                        sendRequest(token);
                    })
                    .catch(function() {
                        // If token fetch fails, fall back to sending without it.
                        sendRequest('');
                    });
            });
        } else {
            // No reCAPTCHA configured.
            sendRequest('');
        }
    });
});
