// Shared branding for existing pages and posts added by the publishing routine.
(function () {
  function slug(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function run() {
    var path = location.pathname;
    var isArticle = /^\/(blog|ai-news)\/.+/.test(path);
    var legacyBrand = document.querySelector('.brand .brand-mark');
    function publishedCover(src) {
      src = src || '';
      return src.indexOf('/assets/photos/') === 0 || src.indexOf('/blog/covers/') === 0;
    }
    var legacyCover = isArticle && Array.prototype.some.call(document.querySelectorAll('.post-cover'), function (im) {
      return !publishedCover(im.getAttribute('src'));
    });
    var missingCover = isArticle && document.querySelector('main article .post-head') && !document.querySelector('main article .post-cover');
    var footer = document.querySelector('body > footer');
    var oldIcon = document.querySelector('link[rel="icon"]:not([href*="fold"]), link[rel="shortcut icon"]:not([href*="fold"])');
    if (!legacyBrand && !legacyCover && !missingCover && (!footer || footer.querySelector('.footer-brand')) && !oldIcon && path !== '/blog/' && path !== '/blog/index.html' && path !== '/ai-news/' && path !== '/ai-news/index.html' && path !== '/') return;

    var cards = Array.prototype.slice.call(document.querySelectorAll('#blog-posts .post-card, .news-card, .ai-news-preview li, .related-posts li'));
    var oldCards = cards.some(function (c) {
      var im = c.querySelector('img');
      return im && !publishedCover(im.getAttribute('src'));
    });
    if (!legacyBrand && !legacyCover && !missingCover && (!footer || footer.querySelector('.footer-brand')) && !oldIcon && !oldCards) return;

    fetch('/assets/brand/site-design.json').then(function (r) {
      if (!r.ok) throw new Error('Design data unavailable');
      return r.json();
    }).then(function (d) {
      function category(value) {
        var k = slug(value);
        return d.categories[k] ? k : (d.aliases[k] || (/ai-news/.test(path) ? 'ai-news' : 'software-engineering'));
      }
      function info(linkPath, fallback) {
        var name = linkPath.split('/').pop().replace(/\.html$/, '');
        if (d.posts[name]) return d.posts[name];
        var c = category(fallback);
        return {category:c,image:d.defaults[c],excerpt:''};
      }
      function setImage(im, name, thumb) {
        im.removeAttribute('srcset');
        im.src='/assets/photos/'+name+(thumb?'-thumb':'')+'.webp';
        im.alt=d.photos[name];
        im.width=thumb?720:1200;
        im.height=thumb?450:750;
      }
      Array.prototype.forEach.call(document.querySelectorAll('a.brand'), function (a) {
        if (!a.querySelector('img')) a.outerHTML=d.brand;
      });
      if (footer && !footer.querySelector('.footer-brand')) footer.insertAdjacentHTML('afterbegin',d.footer);
      if (oldIcon) {
        Array.prototype.forEach.call(document.querySelectorAll('link[rel="icon"],link[rel="shortcut icon"],link[rel="apple-touch-icon"]'),function(l){l.remove();});
        [['icon','/favicon.svg?v=fold'],['apple-touch-icon','/apple-touch-icon.png?v=fold']].forEach(function(x){
          var l=document.createElement('link');l.rel=x[0];l.href=x[1];document.head.appendChild(l);
        });
      }
      if (legacyCover || missingCover) {
        var section='';
        Array.prototype.forEach.call(document.querySelectorAll('script[type="application/ld+json"]'),function(s){
          function walk(o){
            if(!o || typeof o!=='object')return;
            if(o.articleSection)section=o.articleSection;
            Object.keys(o).forEach(function(k){if(typeof o[k]==='object')walk(o[k]);});
          }
          try{walk(JSON.parse(s.textContent));}catch(e){}
        });
        var item=info(path,section);
        var cover=document.querySelector('.post-cover');
        if(!cover){
          cover=document.createElement('img');cover.className='post-cover';
          var head=document.querySelector('main article .post-head');
          if(head)head.insertAdjacentElement('afterend',cover);
        }
        setImage(cover,item.image,false);
        if(cover.parentElement.tagName==='PICTURE')cover.parentElement.replaceWith(cover);
        var og=document.querySelector('meta[property="og:image"]');
        if(og)og.content='https://moorecode.com/assets/photos/'+item.image+'.webp';
      }
      cards.forEach(function(c){
        var a=c.querySelector('h2 a,h3 a,a[href]');
        var im=c.querySelector('img');
        if(!a || !im || publishedCover(im.getAttribute('src')))return;
        var u=new URL(a.href,location.href);
        if(!/^\/(blog|ai-news)\//.test(u.pathname))return;
        var item=info(u.pathname,c.getAttribute('data-topic'));
        setImage(im,item.image,true);
        if(c.matches('.related-posts li'))im.alt='';
        if(c.matches('.post-card')){
          var topic=c.querySelector('.post-card-topic');
          if(topic)topic.textContent=d.categories[item.category];
          var body=c.querySelector('.post-card-body') || c.querySelector('div');
          if(body && !body.querySelector('.arrow')){
            var link=document.createElement('a');link.className='arrow';link.href=a.getAttribute('href');link.textContent='Read the post →';body.appendChild(link);
          }
          if(body && item.excerpt){
            var ps=body.querySelectorAll(':scope > p:not(.post-card-meta)');
            if(ps.length)ps[0].textContent=item.excerpt;
          }
        }
      });
    }).catch(function(){/* CSS and the pages remain usable if the shared data cannot load. */});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);
  else run();
})();
