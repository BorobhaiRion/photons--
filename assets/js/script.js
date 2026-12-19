/* =========================================================
   RION KHAN — Photography Portfolio
   Navigation, phone menu, back to top, scroll reveal, film strips,
   hero entrance, blur-up and curtain photos, lightbox, tilt and analytics.
   ========================================================= */
(function () {
    'use strict';

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Scroll reveal ----------
       Items marked data-reveal fade in once they come within 120px of the
       viewport. An IntersectionObserver does this without measuring the page
       on every scroll event. */
    var revealItems = document.querySelectorAll('[data-reveal]');

    function showAll() {
        for (var i = 0; i < revealItems.length; i++) {
            revealItems[i].classList.add('is-visible');
        }
    }

    if (revealItems.length) {
        if (reduceMotion || !('IntersectionObserver' in window)) {
            showAll();
        } else {
            var revealer = new IntersectionObserver(function (entries) {
                for (var i = 0; i < entries.length; i++) {
                    var entry = entries[i];
                    // Also reveal anything already scrolled past (e.g. after a jump link).
                    if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
                        entry.target.classList.add('is-visible');
                        revealer.unobserve(entry.target);
                    }
                }
            }, { rootMargin: '0px 0px 120px 0px' });

            for (var r = 0; r < revealItems.length; r++) {
                revealer.observe(revealItems[r]);
            }
        }
    }

    /* ---------- Home gallery film strips ----------
       Each chapter becomes one row of photos with a counter and a progress
       line. On computers the chapter pins to the screen and its row glides
       sideways as you scroll down (SPEED px sideways per px scrolled), with a
       slight lean while it moves. On phones, and with reduced motion, you
       swipe the row instead. Without JavaScript the grid stays as it was. */
    var portfolio = document.getElementById('portfolio');
    var chapterEls = portfolio ? portfolio.querySelectorAll('.gallery-chapter') : [];

    if (chapterEls.length) {
        var SPEED = 4;
        var pinQuery = window.matchMedia('(min-width: 721px) and (min-height: 501px)');
        var coarse = window.matchMedia('(pointer: coarse)').matches;
        var chapters = [];
        var pinned = false;

        for (var c = 0; c < chapterEls.length; c++) {
            var el = chapterEls[c];
            var head = el.querySelector('.chapter-head');
            var track = el.querySelector('.portfoliocontainer');
            var items = track ? track.querySelectorAll('.portfolioimage') : [];
            if (!head || !items.length) {
                continue;
            }

            var pin = document.createElement('div');
            var bar = document.createElement('div');
            var hint = document.createElement('span');
            pin.className = 'chapter-pin';
            bar.className = 'chapter-progress';
            bar.setAttribute('aria-hidden', 'true');
            hint.className = 'chapter-hint';
            hint.textContent = (coarse ? 'Swipe' : 'Scroll') + ' \u2192';
            el.insertBefore(pin, head);
            pin.appendChild(head);
            pin.appendChild(bar);
            pin.appendChild(track);
            head.querySelector('.chapter-count').appendChild(hint);

            var title = head.querySelector('.chapter-title');
            track.setAttribute('role', 'region');
            track.setAttribute('aria-label', (title ? title.textContent : 'Chapter') + ' photos');
            track.tabIndex = 0;

            for (var k = 0; k < items.length; k++) {
                var photo = items[k].querySelector('img');
                var w = photo && parseFloat(photo.getAttribute('width'));
                var h = photo && parseFloat(photo.getAttribute('height'));
                if (w && h) {
                    items[k].style.setProperty('--ar', (w / h).toFixed(4));
                }
            }

            chapters.push({
                el: el,
                track: track,
                items: items,
                bar: bar,
                count: head.querySelector('.chapter-count b'),
                centers: [],
                overflow: 0,
                index: 0
            });
        }

        portfolio.classList.add('strips', 'js-ready');

        // The photo under a focus point that travels from the left edge (start)
        // to the right edge (end) of the screen, so the count runs 01 → last.
        var follow = function (chapter, progress, shift) {
            var focus = shift + progress * chapter.track.clientWidth;
            var best = 0;
            for (var i = 1; i < chapter.centers.length; i++) {
                if (Math.abs(chapter.centers[i] - focus) < Math.abs(chapter.centers[best] - focus)) {
                    best = i;
                }
            }
            if (best !== chapter.index) {
                chapter.index = best;
                chapter.count.textContent = (best < 9 ? '0' : '') + (best + 1);
            }
            chapter.bar.style.setProperty('--progress', progress.toFixed(4));
        };

        var lastY = window.pageYOffset || 0;
        var lean = 0;
        var queued = false;

        var render = function () {
            queued = false;
            var y = window.pageYOffset || 0;
            var speed = y - lastY;
            lastY = y;
            if (!pinned) {
                return;
            }

            lean += (Math.max(-3, Math.min(3, speed * -0.08)) - lean) * 0.2;
            if (Math.abs(lean) < 0.02) {
                lean = 0;
            }

            for (var i = 0; i < chapters.length; i++) {
                var ch = chapters[i];
                var box = ch.el.getBoundingClientRect();
                if (box.bottom < -50 || box.top > window.innerHeight + 50) {
                    continue;
                }
                var span = ch.el.offsetHeight - window.innerHeight;
                var progress = span > 0 ? Math.min(1, Math.max(0, -box.top / span)) : 0;
                var shift = progress * ch.overflow;
                ch.track.style.transform = 'translate3d(' + (-shift).toFixed(1) + 'px,0,0) skewX(' + lean.toFixed(2) + 'deg)';
                follow(ch, progress, shift);
            }

            if (lean !== 0) {
                queue();   // let the lean settle after scrolling stops
            }
        };

        var queue = function () {
            if (!queued) {
                queued = true;
                window.requestAnimationFrame(render);
            }
        };

        var measure = function () {
            pinned = pinQuery.matches && !reduceMotion;
            portfolio.classList.toggle('strips--pin', pinned);
            portfolio.classList.toggle('strips--swipe', !pinned);

            for (var i = 0; i < chapters.length; i++) {
                var ch = chapters[i];
                ch.track.style.transform = '';
                ch.centers = [];
                for (var j = 0; j < ch.items.length; j++) {
                    ch.centers.push(ch.items[j].offsetLeft + ch.items[j].offsetWidth / 2);
                }
                if (pinned) {
                    var last = ch.items[ch.items.length - 1];
                    var pad = parseFloat(window.getComputedStyle(ch.track).paddingLeft) || 0;
                    ch.overflow = Math.max(0, last.offsetLeft + last.offsetWidth + pad - ch.track.clientWidth);
                    ch.el.style.setProperty('--pin-h', Math.round(ch.overflow / SPEED + window.innerHeight) + 'px');
                } else {
                    ch.overflow = 0;
                    ch.el.style.removeProperty('--pin-h');
                }
                swiped(ch);
            }
            render();
        };

        // Swiping: the counter and progress line follow the strip, and the
        // photo in the middle sits at full size while its neighbours shrink a
        // little as they slide away (the separate `scale` property leaves the
        // reveal's transform alone).
        var swiped = function (ch) {
            var j;
            if (pinned) {
                for (j = 0; j < ch.items.length; j++) {
                    ch.items[j].style.scale = '';
                }
                return;
            }
            var width = ch.track.clientWidth;
            var max = ch.track.scrollWidth - width;
            follow(ch, max > 0 ? ch.track.scrollLeft / max : 0, ch.track.scrollLeft);
            if (reduceMotion) {
                return;
            }
            var middle = ch.track.scrollLeft + width / 2;
            for (j = 0; j < ch.items.length; j++) {
                var away = Math.min(1, Math.abs(ch.centers[j] - middle) / width);
                ch.items[j].style.scale = (1 - away * 0.14).toFixed(3);
            }
        };

        chapters.forEach(function (ch) {
            var ticking = false;
            ch.track.addEventListener('scroll', function () {
                if (!ticking) {
                    ticking = true;
                    window.requestAnimationFrame(function () {
                        ticking = false;
                        swiped(ch);
                    });
                }
            }, { passive: true });
        });

        // Photos in a chapter start loading as the chapter comes near, since
        // most of them sit off to the side where lazy loading can't see them.
        if ('IntersectionObserver' in window) {
            var loader = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        var lazy = entry.target.querySelectorAll('img[loading="lazy"]');
                        for (var i = 0; i < lazy.length; i++) {
                            lazy[i].loading = 'eager';
                        }
                        loader.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '200% 0px' });
            chapters.forEach(function (ch) {
                loader.observe(ch.el);
            });
        }

        var resizeTimer;
        window.addEventListener('resize', function () {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(measure, 150);
        });
        window.addEventListener('scroll', queue, { passive: true });
        measure();
    }

    /* ---------- Navigation and back to top ----------
       One read of the scroll position per animation frame. The round
       back-to-top button appears after two screens and its ring fills with
       how far down the page you are. */
    var navbar = document.getElementById('navbar');
    var toTop = document.createElement('button');
    toTop.type = 'button';
    toTop.className = 'to-top';
    toTop.setAttribute('aria-label', 'Back to top');
    toTop.innerHTML =
        '<svg viewBox="0 0 52 52" aria-hidden="true">' +
        '<circle class="to-top-track" cx="26" cy="26" r="24" pathLength="100"></circle>' +
        '<circle class="to-top-ring" cx="26" cy="26" r="24" pathLength="100"></circle></svg>' +
        '<span class="to-top-arrow" aria-hidden="true">\u2191</span>';
    document.body.appendChild(toTop);
    toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        var skip = document.querySelector('#navbar a');
        if (skip) {
            skip.focus({ preventScroll: true });
        }
    });
    var previous = window.pageYOffset || 0;
    var ticking = false;
    var solidPoint = 40;
    var hidePoint = 180;

    function update() {
        var current = window.pageYOffset || 0;

        if (navbar) {
            navbar.classList.toggle('nav--solid', current > solidPoint);
            navbar.classList.toggle('nav--hidden', current > previous && current > hidePoint);
        }

        var max = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? Math.min(1, Math.max(0, current / max)) : 0;
        toTop.style.setProperty('--progress', ratio.toFixed(4));
        toTop.classList.toggle('is-shown', current > window.innerHeight * 2);

        previous = current;
        ticking = false;
    }

    window.addEventListener('scroll', function () {
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(update);
        }
    }, { passive: true });

    update();

    /* ---------- Phone menu ----------
       The Menu button (below 720px) opens a full-screen menu made from the
       nav's own links and the page's social links, so each page keeps a
       single list of links. */
    var toggle = navbar && navbar.querySelector('.nav-toggle');

    if (toggle) {
        var toggleLabel = toggle.querySelector('.nav-toggle-label') || toggle;
        var menu = document.createElement('div');
        var list = document.createElement('ul');
        var navLinks = navbar.querySelectorAll('.linkbox > a.title');
        var pageOf = function (url) {
            return url.split('#')[0].split('?')[0].replace(/index\.html$/, '');
        };
        var here = pageOf(window.location.href);

        menu.className = 'site-menu';
        menu.id = 'site-menu';
        menu.setAttribute('role', 'dialog');
        menu.setAttribute('aria-modal', 'true');
        menu.setAttribute('aria-label', 'Site menu');
        list.className = 'site-menu-links';

        for (var n = 0; n < navLinks.length; n++) {
            var source = navLinks[n];
            var words = source.textContent.trim().toLowerCase();
            var item = document.createElement('li');
            var link = document.createElement('a');
            var num = document.createElement('span');

            link.href = source.getAttribute('href');
            link.style.setProperty('--i', n);
            // "active" marks the section (Projects stays teal on every project page);
            // only the link to this exact page counts as the current page.
            if (source.classList.contains('active')) {
                link.className = 'active';
                link.setAttribute('aria-current', pageOf(link.href) === here ? 'page' : 'true');
            }
            num.className = 'site-menu-num';
            num.setAttribute('aria-hidden', 'true');
            num.textContent = '0' + (n + 1);
            link.appendChild(num);
            link.appendChild(document.createTextNode(words.charAt(0).toUpperCase() + words.slice(1)));
            item.appendChild(link);
            list.appendChild(item);
        }
        menu.appendChild(list);

        var socialLinks = document.querySelectorAll('.footer-social a');
        if (!socialLinks.length) {
            socialLinks = document.querySelectorAll('.coversocial a');
        }
        if (socialLinks.length) {
            var social = document.createElement('div');
            social.className = 'site-menu-social';
            for (var s = 0; s < socialLinks.length; s++) {
                var copy = document.createElement('a');
                copy.href = socialLinks[s].href;
                copy.textContent = socialLinks[s].textContent.trim();
                copy.target = '_blank';
                copy.rel = 'noopener noreferrer';
                social.appendChild(copy);
            }
            menu.appendChild(social);
        }

        document.body.appendChild(menu);

        var isOpen = false;

        var setMenu = function (open, returnFocus) {
            isOpen = open;
            menu.classList.toggle('is-open', open);
            navbar.classList.toggle('nav--open', open);
            document.documentElement.classList.toggle('menu-open', open);
            toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggleLabel.textContent = open ? 'Close' : 'Menu';
            if (open) {
                var first = menu.querySelector('a');
                if (first) {
                    first.focus({ preventScroll: true });
                }
            } else if (returnFocus) {
                toggle.focus({ preventScroll: true });
            }
        };

        toggle.addEventListener('click', function () {
            setMenu(!isOpen, true);
        });

        // A link to the page already open only needs the menu out of the way.
        menu.addEventListener('click', function (event) {
            var target = event.target.closest('a');
            if (target && !target.target && pageOf(target.href) === here) {
                event.preventDefault();
                setMenu(false, true);
            }
        });

        // Esc closes; Tab stays inside the button and the menu while open.
        document.addEventListener('keydown', function (event) {
            if (!isOpen) {
                return;
            }
            if (event.key === 'Escape') {
                setMenu(false, true);
            } else if (event.key === 'Tab') {
                var stops = [toggle].concat(Array.prototype.slice.call(menu.querySelectorAll('a')));
                var at = stops.indexOf(document.activeElement);
                var next = event.shiftKey ? at - 1 : at + 1;
                if (at === -1) {
                    next = 0;
                } else if (next < 0) {
                    next = stops.length - 1;
                } else if (next >= stops.length) {
                    next = 0;
                }
                event.preventDefault();
                stops[next].focus();
            }
        });

        // Turning a phone sideways or widening the window brings back the full nav.
        var wide = window.matchMedia('(min-width: 721px)');
        var onWide = function (query) {
            if (query.matches && isOpen) {
                setMenu(false, false);
            }
        };
        if (wide.addEventListener) {
            wide.addEventListener('change', onWide);
        } else if (wide.addListener) {
            wide.addListener(onWide);
        }

        // Coming back with the Back button shows the page, not the open menu.
        window.addEventListener('pageshow', function (event) {
            if (event.persisted && isOpen) {
                setMenu(false, false);
            }
        });
    }

    /* ---------- Hero entrance ----------
       The header title rises in letter by letter (the CSS sets the timing
       from --ci). Screen readers keep reading whole words through
       aria-label. */
    var heroTitle = document.querySelector('header h1');

    if (heroTitle && !reduceMotion) {
        var charIndex = 0;
        var splitText = function (node) {
            var parts = node.textContent.split(/(\s+)/);
            var frag = document.createDocumentFragment();
            parts.forEach(function (part) {
                if (!part) {
                    return;
                }
                if (/^\s+$/.test(part)) {
                    frag.appendChild(document.createTextNode(' '));
                    return;
                }
                var word = document.createElement('span');
                word.className = 'word';
                word.setAttribute('aria-hidden', 'true');
                for (var i = 0; i < part.length; i++) {
                    var ch = document.createElement('span');
                    ch.className = 'char';
                    ch.style.setProperty('--ci', charIndex++);
                    ch.textContent = part.charAt(i);
                    word.appendChild(ch);
                }
                frag.appendChild(word);
            });
            node.parentNode.replaceChild(frag, node);
        };
        var labelled = [heroTitle].concat(Array.prototype.slice.call(heroTitle.querySelectorAll('a')));
        labelled.forEach(function (el) {
            el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
        });
        var walker = document.createTreeWalker(heroTitle, NodeFilter.SHOW_TEXT);
        var textNodes = [];
        while (walker.nextNode()) {
            if (walker.currentNode.textContent.trim()) {
                textNodes.push(walker.currentNode);
            }
        }
        textNodes.forEach(splitText);
        heroTitle.classList.add('hero-title', 'is-split');
    }

    /* ---------- Photos: blur-up, curtain reveal ----------
       Gallery photos carry a tiny blurred preview (--lqip, written into the
       page by tools/build_images.py). A photo still loading is hidden over
       its preview and fades in when ready. Photos on project pages open like
       a shutter as they scroll into view. */
    var photoFrames = document.querySelectorAll('picture[style*="--lqip"]');

    Array.prototype.forEach.call(photoFrames, function (frame) {
        var img = frame.querySelector('img');
        if (!img || (img.complete && img.naturalWidth)) {
            return;
        }
        frame.classList.add('lqip-wait');
        var done = function () {
            frame.classList.remove('lqip-wait');
            if (!reduceMotion) {
                frame.classList.add('lqip-in');
            }
        };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', function () {
            frame.classList.remove('lqip-wait');
        }, { once: true });
    });

    if (!reduceMotion && 'IntersectionObserver' in window) {
        var curtains = Array.prototype.filter.call(photoFrames, function (frame) {
            return !frame.closest('#portfolio');
        });
        var opener = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
                    entry.target.classList.add('is-open');
                    opener.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -12% 0px' });
        curtains.forEach(function (frame) {
            frame.classList.add('curtain');
            opener.observe(frame);
        });
    }

    /* ---------- Lightbox ----------
       Any gallery photo opens full screen. The photo flies from its place
       on the page; arrows, swipes and the arrow keys move through the page's
       photos, Esc or a tap outside closes. */
    var thumbs = Array.prototype.map.call(photoFrames, function (frame) {
        return frame.querySelector('img');
    }).filter(Boolean);

    if (thumbs.length) {
        var box = document.createElement('div');
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Photo viewer');
        box.innerHTML =
            '<p class="lb-count" aria-live="polite"></p>' +
            '<figure class="lb-stage"><picture><source type="image/avif"><img class="lb-img" alt=""></picture>' +
            '<figcaption class="lb-caption"></figcaption></figure>' +
            '<button class="lb-btn lb-close" type="button" aria-label="Close">\u2715</button>' +
            '<button class="lb-btn lb-prev" type="button" aria-label="Previous photo">\u2039</button>' +
            '<button class="lb-btn lb-next" type="button" aria-label="Next photo">\u203A</button>';
        document.body.appendChild(box);

        var lbSource = box.querySelector('source');
        var lbImg = box.querySelector('.lb-img');
        var lbCaption = box.querySelector('.lb-caption');
        var lbCount = box.querySelector('.lb-count');
        var lbButtons = box.querySelectorAll('.lb-btn');
        var lbAt = -1;
        var single = thumbs.length < 2;

        if (single) {
            box.querySelector('.lb-prev').hidden = true;
            box.querySelector('.lb-next').hidden = true;
        }

        var pad2 = function (n) {
            return (n < 10 ? '0' : '') + n;
        };

        // The photo's size on screen, worked out from its shape so the
        // flight can start before it has loaded.
        var fit = function (img) {
            var w = parseFloat(img.getAttribute('width')) || img.naturalWidth || 3;
            var h = parseFloat(img.getAttribute('height')) || img.naturalHeight || 2;
            var narrow = window.innerWidth <= 720;
            var maxW = narrow ? window.innerWidth - 2 * (parseFloat(getComputedStyle(box.querySelector('.lb-stage')).paddingLeft) || 18) : Math.min(window.innerWidth * 0.92, 1600);
            var short = window.innerHeight <= 500;   // a phone on its side
            if (short) {
                maxW = window.innerWidth - 150;           // room for the side arrows
            }
            var maxH = window.innerHeight - (short ? 64 : 170);
            var scale = Math.min(maxW / w, maxH / h);
            lbImg.style.width = Math.round(w * scale) + 'px';
            lbImg.style.height = Math.round(h * scale) + 'px';
        };

        var show = function (index, direction) {
            lbAt = (index + thumbs.length) % thumbs.length;
            var thumb = thumbs[lbAt];
            var source = thumb.parentNode.querySelector('source');
            lbSource.srcset = source ? source.srcset : '';
            lbSource.sizes = '(max-width: 720px) 100vw, 92vw';
            lbImg.src = thumb.currentSrc || thumb.src;
            lbImg.alt = thumb.alt;
            lbCaption.textContent = thumb.alt;
            lbCount.innerHTML = '<b>' + pad2(lbAt + 1) + '</b> / ' + pad2(thumbs.length);
            fit(thumb);
            lbImg.classList.remove('from-left', 'from-right');
            if (direction && !reduceMotion) {
                void lbImg.offsetWidth;
                lbImg.classList.add(direction > 0 ? 'from-right' : 'from-left');
            }
            // Fetch the neighbours so the next photo is ready.
            [lbAt + 1, lbAt - 1].forEach(function (n) {
                var t = thumbs[(n + thumbs.length) % thumbs.length];
                if (t.loading === 'lazy') {
                    t.loading = 'eager';
                }
            });
        };

        // Fly between the photo on the page and its place in the viewer.
        var flight = function (thumb, outward) {
            var from = thumb.getBoundingClientRect();
            var to = lbImg.getBoundingClientRect();
            if (reduceMotion || !from.width || from.bottom < 0 || from.top > window.innerHeight) {
                return false;
            }
            var t = 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' +
                (from.width / to.width) + ',' + (from.height / to.height) + ')';
            lbImg.classList.remove('is-flying', 'from-left', 'from-right');
            if (outward) {
                lbImg.style.transform = t;
                void lbImg.offsetWidth;
                lbImg.classList.add('is-flying');
                lbImg.style.transform = '';
            } else {
                lbImg.classList.add('is-flying');
                lbImg.style.transform = t;
            }
            return true;
        };

        var lastFocus = null;

        var openBox = function (index) {
            lastFocus = document.activeElement;
            show(index, 0);
            document.documentElement.classList.add('lightbox-open');
            box.classList.add('is-open');
            flight(thumbs[lbAt], true);
            box.querySelector('.lb-close').focus({ preventScroll: true });
            document.dispatchEvent(new CustomEvent('lightbox', { detail: true }));
        };

        var closeBox = function () {
            if (lbAt < 0) {
                return;
            }
            var thumb = thumbs[lbAt];
            flight(thumb, false);
            box.classList.remove('is-open');
            document.documentElement.classList.remove('lightbox-open');
            lbAt = -1;
            window.setTimeout(function () {
                if (lbAt < 0) {
                    lbImg.classList.remove('is-flying');
                    lbImg.style.transform = '';
                }
            }, 400);
            if (lastFocus && lastFocus.focus) {
                lastFocus.focus({ preventScroll: true });
            }
            document.dispatchEvent(new CustomEvent('lightbox', { detail: false }));
        };

        var step = function (by) {
            if (!single) {
                show(lbAt + by, by);
            }
        };

        thumbs.forEach(function (thumb, i) {
            thumb.classList.add('zoomable');
            thumb.tabIndex = 0;
            thumb.setAttribute('role', 'button');
            thumb.setAttribute('aria-label', 'View photo: ' + (thumb.alt || 'photo ' + (i + 1)));
            thumb.addEventListener('click', function () {
                openBox(i);
            });
            thumb.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openBox(i);
                }
            });
        });

        box.querySelector('.lb-close').addEventListener('click', closeBox);
        box.querySelector('.lb-prev').addEventListener('click', function () {
            step(-1);
        });
        box.querySelector('.lb-next').addEventListener('click', function () {
            step(1);
        });
        box.addEventListener('click', function (event) {
            if (event.target === box || event.target.classList.contains('lb-stage')) {
                closeBox();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (lbAt < 0) {
                return;
            }
            if (event.key === 'Escape') {
                closeBox();
            } else if (event.key === 'ArrowRight') {
                step(1);
            } else if (event.key === 'ArrowLeft') {
                step(-1);
            } else if (event.key === 'Tab') {
                var stops = Array.prototype.filter.call(lbButtons, function (b) {
                    return !b.hidden;
                });
                var at = stops.indexOf(document.activeElement);
                var next = event.shiftKey ? at - 1 : at + 1;
                event.preventDefault();
                stops[(next + stops.length) % stops.length].focus();
            }
        });

        // Swipe sideways to move, down to close.
        var startX = 0;
        var startY = 0;
        var tracking = false;
        box.addEventListener('pointerdown', function (event) {
            if (event.target.closest('.lb-btn')) {
                return;
            }
            tracking = true;
            startX = event.clientX;
            startY = event.clientY;
        });
        box.addEventListener('pointerup', function (event) {
            if (!tracking) {
                return;
            }
            tracking = false;
            var dx = event.clientX - startX;
            var dy = event.clientY - startY;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
                step(dx < 0 ? 1 : -1);
            } else if (dy > 90) {
                closeBox();
            }
        });
        box.addEventListener('pointercancel', function () {
            tracking = false;
        });

        window.addEventListener('resize', function () {
            if (lbAt >= 0) {
                fit(thumbs[lbAt]);
            }
        });
    }

    /* ---------- Tilt and "View" cursor ----------
       With a mouse only: cards and home gallery photos lean toward the
       pointer, and a teal disc saying View follows it over anything that
       opens. Touch screens and reduced motion get neither. */
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (finePointer && !reduceMotion) {
        var cursor = document.createElement('div');
        cursor.className = 'view-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        cursor.textContent = 'View';
        document.body.appendChild(cursor);
        document.documentElement.classList.add('has-view-cursor');

        var OPENS = '.zoomable, a.projcard, .footer-card';
        var TILTS = '#portfolio .portfolioimage, a.projcard, .footer-card';
        var mouseX = 0;
        var mouseY = 0;
        var tilted = null;
        var tiltX = 0;
        var tiltY = 0;
        var goalX = 0;
        var goalY = 0;
        var frame = false;
        var viewerOpen = false;

        var paint = function () {
            frame = false;
            cursor.style.transform = 'translate3d(' + mouseX + 'px,' + mouseY + 'px,0)';
            if (!tilted) {
                return;
            }
            tiltX += (goalX - tiltX) * 0.18;
            tiltY += (goalY - tiltY) * 0.18;
            var still = Math.abs(goalX - tiltX) < 0.01 && Math.abs(goalY - tiltY) < 0.01;
            var angle = Math.sqrt(tiltX * tiltX + tiltY * tiltY);
            tilted.style.rotate = angle < 0.01 ? '' : tiltY.toFixed(3) + ' ' + tiltX.toFixed(3) + ' 0 ' + angle.toFixed(2) + 'deg';
            if (still && goalX === 0 && goalY === 0) {
                tilted.style.rotate = '';
                tilted = null;
            } else if (!still) {
                ask();
            }
        };

        var ask = function () {
            if (!frame) {
                frame = true;
                window.requestAnimationFrame(paint);
            }
        };

        var release = function () {
            goalX = 0;
            goalY = 0;
            ask();
        };

        document.addEventListener('mousemove', function (event) {
            mouseX = event.clientX;
            mouseY = event.clientY;
            var target = event.target.closest ? event.target : null;
            var opens = target && !viewerOpen && target.closest(OPENS);
            cursor.classList.toggle('is-on', !!opens);
            var lean = target && !viewerOpen && target.closest(TILTS);
            if (lean) {
                if (lean !== tilted) {
                    if (tilted) {
                        tilted.style.rotate = '';
                    }
                    tilted = lean;
                    tiltX = 0;
                    tiltY = 0;
                    var parent = lean.parentElement;
                    var r = lean.getBoundingClientRect();
                    var pr = parent.getBoundingClientRect();
                    parent.style.perspective = '1000px';
                    parent.style.perspectiveOrigin = (r.left - pr.left + r.width / 2) + 'px ' + (r.top - pr.top + r.height / 2) + 'px';
                }
                var rect = lean.getBoundingClientRect();
                var MAX = 6;
                goalX = ((event.clientX - rect.left) / rect.width - 0.5) * 2 * MAX;
                goalY = -((event.clientY - rect.top) / rect.height - 0.5) * 2 * MAX;
            } else if (tilted) {
                release();
            }
            ask();
        }, { passive: true });

        document.addEventListener('mouseleave', function () {
            cursor.classList.remove('is-on');
            release();
        });
        window.addEventListener('scroll', function () {
            if (tilted) {
                release();
            }
        }, { passive: true });
        document.addEventListener('lightbox', function (event) {
            viewerOpen = event.detail;
            cursor.classList.remove('is-on');
            release();
        });
    }

    /* ---------- Google Analytics ----------
       Queued now, loaded once the page has finished loading and the browser
       is idle, so it never competes with the photos. */
    var GA_ID = 'G-9T1GT9RXZY';

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
        window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);

    function loadAnalytics() {
        var tag = document.createElement('script');
        tag.async = true;
        tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
        document.head.appendChild(tag);
    }

    function whenIdle() {
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(loadAnalytics, { timeout: 3000 });
        } else {
            window.setTimeout(loadAnalytics, 1000);
        }
    }

    if (document.readyState === 'complete') {
        whenIdle();
    } else {
        window.addEventListener('load', whenIdle);
    }
})();
