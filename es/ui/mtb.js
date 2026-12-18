window.MTB={
root:'./',esc:function(t){var el=document.createElement('div');el.textContent=String(t);return el.innerHTML.replace(/"/g,'&quot;');},
library:function(){return fetch('data/library.json',{cache:'no-cache'}).then(function(r){return r.json()})},
books:function(lib){return lib.books},bookUrl:function(){return 'index.html#library'},
chapterUrl:function(book,n){return 'chapter.html?book='+encodeURIComponent(book)+'&c='+n;}
};