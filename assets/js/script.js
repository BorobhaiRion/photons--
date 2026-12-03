(function () {
    var navbar = document.getElementById('navbar');
    var progress = document.querySelector('.scroll-progress');
    var previous = window.pageYOffset || document.documentElement.scrollTop || 0;
    var ticking = false;
    var solidPoint = 40;
    var hidePoint = 180;

    var revealItems = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function revealVisible() {
        if (!revealItems.length) {
            return;
        }

        var limit = window.innerHeight + 120;
        var shown = [];
        var remaining = [];

        for (var i = 0; i < revealItems.length; i++) {
            var item = revealItems[i];
            if (item.getBoundingClientRect().top < limit) {
                shown.push(item);
            } else {
                remaining.push(item);
            }
        }

        for (var j = 0; j < shown.length; j++) {
            shown[j].classList.add('is-visible');
        }

        revealItems = remaining;
    }

    function updateNav() {
        var current = window.pageYOffset || document.documentElement.scrollTop || 0;

        if (navbar) {
            if (current > solidPoint) {
                navbar.classList.add('nav--solid');
            } else {
                navbar.classList.remove('nav--solid');
            }

            if (current > previous && current > hidePoint) {
                navbar.classList.add('nav--hidden');
            } else {
                navbar.classList.remove('nav--hidden');
            }
        }

        if (progress) {
            var max = document.documentElement.scrollHeight - window.innerHeight;
            var ratio = max > 0 ? current / max : 0;
            progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, ratio)) + ')';
        }

        previous = current;
        ticking = false;
    }

    function onScroll() {
        revealVisible();

        if (!ticking) {
            window.requestAnimationFrame(updateNav);
            ticking = true;
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', revealVisible);

    if (reduceMotion) {
        for (var i = 0; i < revealItems.length; i++) {
            revealItems[i].classList.add('is-visible');
        }
        revealItems = [];
    }

    revealVisible();
    updateNav();
})();
