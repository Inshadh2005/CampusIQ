import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { HiOutlineRefresh, HiOutlineCheck, HiOutlineArrowRight } from 'react-icons/hi';
import { FiRotateCw } from 'react-icons/fi';
import { getFlashcardDecks, getDueFlashcards, reviewFlashcard, generateFlashcards } from '../../api/study';
import Card, { EmptyState } from '../../components/Card';
import { PageLoader } from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';

const SM2_BUTTONS = [
  { label: 'Again', quality: 0, color: 'bg-red-100 text-red-700 hover:bg-red-200 border-red-200' },
  { label: 'Hard', quality: 2, color: 'bg-orange-100 text-orange-700 hover:bg-orange-200 border-orange-200' },
  { label: 'Good', quality: 3, color: 'bg-green-100 text-green-700 hover:bg-green-200 border-green-200' },
  { label: 'Easy', quality: 5, color: 'bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200' },
];

export default function Flashcards() {
  const [isFlipped, setIsFlipped] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedDeck, setSelectedDeck] = useState(null);
  const [generateTopic, setGenerateTopic] = useState('');
  const queryClient = useQueryClient();

  const { data: decks, isLoading } = useQuery({
    queryKey: ['flashcard-decks'],
    queryFn: async () => {
      const res = await getFlashcardDecks();
      return res.data.decks || [];
    },
  });

  const { data: dueCards } = useQuery({
    queryKey: ['due-flashcards'],
    queryFn: async () => {
      const res = await getDueFlashcards();
      return res.data.cards || [];
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ deckId, cardId, quality }) => reviewFlashcard(deckId, cardId, quality),
    onSuccess: () => {
      queryClient.invalidateQueries(['due-flashcards']);
      nextCard();
    },
  });

  const generateMutation = useMutation({
    mutationFn: (data) => generateFlashcards(data),
    onSuccess: () => {
      toast.success('Flashcards generated!');
      queryClient.invalidateQueries(['flashcard-decks']);
      queryClient.invalidateQueries(['due-flashcards']);
      setGenerateTopic('');
    },
    onError: () => toast.error('Generation failed'),
  });

  const cards = selectedDeck ? (selectedDeck.cards || []) : (dueCards || []);
  const currentCard = cards[currentIdx];

  const nextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      if (currentIdx < cards.length - 1) {
        setCurrentIdx(currentIdx + 1);
      } else {
        toast.success('Review session complete!');
        setSelectedDeck(null);
        setCurrentIdx(0);
      }
    }, 200);
  };

  const handleReview = (quality) => {
    if (!currentCard) return;
    reviewMutation.mutate({
      deckId: currentCard.deckId || selectedDeck?._id,
      cardId: currentCard._id,
      quality,
    });
  };

  if (isLoading) return <PageLoader />;

  // If reviewing cards
  if (currentCard && (selectedDeck || dueCards?.length > 0)) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Flashcard Review</h1>
            <p className="page-subtitle">Card {currentIdx + 1} of {cards.length}</p>
          </div>
          <button
            onClick={() => { setSelectedDeck(null); setCurrentIdx(0); setIsFlipped(false); }}
            className="btn-secondary text-sm"
          >
            Exit Review
          </button>
        </div>

        {/* Progress */}
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-campus-purple-500 rounded-full"
            animate={{ width: `${((currentIdx + 1) / cards.length) * 100}%` }}
          />
        </div>

        {/* Flashcard */}
        <div className="perspective-1000">
          <motion.div
            className="relative w-full min-h-[300px] cursor-pointer"
            onClick={() => setIsFlipped(!isFlipped)}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={isFlipped ? 'back' : 'front'}
                initial={{ rotateY: 90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                exit={{ rotateY: -90, opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="min-h-[300px] flex flex-col items-center justify-center text-center p-8">
                  <span className={`text-xs font-medium px-3 py-1 rounded-full mb-4 ${
                    isFlipped ? 'bg-green-100 text-green-700' : 'bg-campus-purple-100 text-campus-purple-700'
                  }`}>
                    {isFlipped ? 'Answer' : 'Question'}
                  </span>
                  <p className="text-lg font-medium text-gray-900">
                    {isFlipped ? currentCard.answer : currentCard.question}
                  </p>
                  {!isFlipped && (
                    <p className="mt-4 text-sm text-gray-400 flex items-center gap-1">
                      <FiRotateCw className="h-4 w-4" /> Click to reveal answer
                    </p>
                  )}
                </Card>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* SM-2 Buttons */}
        {isFlipped && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-4 gap-3"
          >
            {SM2_BUTTONS.map((btn) => (
              <button
                key={btn.label}
                onClick={() => handleReview(btn.quality)}
                className={`py-3 px-4 rounded-xl border font-medium text-sm transition-all ${btn.color}`}
              >
                {btn.label}
              </button>
            ))}
          </motion.div>
        )}
      </div>
    );
  }

  // Deck Selection
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Flashcards</h1>
        <p className="page-subtitle">Spaced repetition for effective learning</p>
      </div>

      {/* Due Cards Alert */}
      {dueCards?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-xl bg-campus-purple-50 border border-campus-purple-200 flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <HiOutlineRefresh className="h-5 w-5 text-campus-purple-600" />
            <div>
              <p className="font-medium text-campus-purple-900">{dueCards.length} cards due for review</p>
              <p className="text-sm text-campus-purple-600">Don't break your streak!</p>
            </div>
          </div>
          <button
            onClick={() => setCurrentIdx(0)}
            className="btn-primary bg-campus-purple-600 hover:bg-campus-purple-700"
          >
            Review Now
          </button>
        </motion.div>
      )}

      {/* Generate */}
      <Card>
        <h3 className="font-semibold text-gray-900 mb-3">Generate New Flashcards</h3>
        <div className="flex gap-3">
          <input
            value={generateTopic}
            onChange={(e) => setGenerateTopic(e.target.value)}
            className="input-field flex-1"
            placeholder="Enter topic (e.g., Binary Trees, SQL Joins)"
          />
          <button
            onClick={() => generateMutation.mutate({ topic: generateTopic, count: 10 })}
            disabled={!generateTopic || generateMutation.isPending}
            className="btn-primary"
          >
            {generateMutation.isPending ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </Card>

      {/* Decks */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Decks</h2>
        {decks?.length === 0 ? (
          <EmptyState title="No flashcard decks" description="Generate flashcards from a topic above" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {decks?.map((deck) => (
              <Card
                key={deck._id}
                hover
                onClick={() => { setSelectedDeck(deck); setCurrentIdx(0); setIsFlipped(false); }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-gray-900">{deck.topic || deck.name}</h4>
                    <p className="text-sm text-gray-500 mt-0.5">{deck.cards?.length || 0} cards</p>
                  </div>
                  <HiOutlineArrowRight className="h-4 w-4 text-gray-400" />
                </div>
                {deck.dueCount > 0 && (
                  <p className="mt-2 text-xs text-campus-purple-600 font-medium">
                    {deck.dueCount} due for review
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
