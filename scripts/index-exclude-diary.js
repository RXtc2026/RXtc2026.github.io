'use strict';

const pagination = require('hexo-pagination');

const DIARY_CATEGORY = '日记';

function isDiary(post) {
  if (!post.categories || typeof post.categories.toArray !== 'function') return false;
  return post.categories.toArray().some((category) => category.name === DIARY_CATEGORY);
}

// 覆盖默认首页生成器：首页只显示普通文章，不显示「日记」分类
hexo.extend.generator.register('index', function (locals) {
  const config = this.config;
  const indexConfig = config.index_generator || {};

  const posts = locals.posts
    .sort(indexConfig.order_by || '-date')
    .filter((post) => !isDiary(post));

  // 保持 sticky 文章的置顶行为
  posts.data.sort((a, b) => (b.sticky || 0) - (a.sticky || 0));

  const paginationDir = indexConfig.pagination_dir || config.pagination_dir || 'page';
  const path = indexConfig.path || '';

  return pagination(path, posts, {
    perPage: indexConfig.per_page,
    layout: indexConfig.layout || ['index', 'archive'],
    format: paginationDir + '/%d/',
    data: {
      __index: true
    }
  });
});
