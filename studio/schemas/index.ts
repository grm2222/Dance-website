import { bodyImage } from './bodyImage';
import { localeBlockContent, localeString, localeText } from './locale';
import { ctaLink, navChild, navItem } from './navItem';
import { newsArticle } from './newsArticle';
import { page } from './page';
import { newsCategory } from './newsCategory';
import { event } from './event';
import { dancer, dancerResult } from './dancer';
import { galleryImage } from './galleryImage';
import { siteSettings } from './siteSettings';
import { pageContent } from './pageContent';
import { registrationRequest } from './registrationRequest';
import { dancerRegistrationRequest } from './dancerRegistrationRequest';

export const schemaTypes = [
  // objects
  bodyImage,
  localeString,
  localeText,
  localeBlockContent,
  ctaLink,
  navChild,
  navItem,
  dancerResult,
  // documents
  page,
  newsArticle,
  newsCategory,
  event,
  dancer,
  galleryImage,
  siteSettings,
  pageContent,
  registrationRequest,
  dancerRegistrationRequest,
];
