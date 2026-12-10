import { Query, ID } from "node-appwrite";

const createNewMockTest = async ({
  paperId,
  userId,
  userName = null,
  error,
  database,
  databaseId: passedDatabaseId,
  questionPapersCollectionId: passedQuestionPapersCollectionId,
}) => {
  const databaseId = passedDatabaseId || process.env.APPWRITE_DATABASE_ID;
  const questionPapersCollectionId = passedQuestionPapersCollectionId || process.env.QUESTIONPAPER_COLLECTION_ID;
  try {
    const paperResponse = await database.listRows({
      databaseId,
      tableId: questionPapersCollectionId,
      queries: [Query.equal("paperId", paperId), Query.or([Query.equal("isOriginal", true), Query.equal("userId", userId)])]
    });

    const rows = paperResponse.rows || paperResponse.documents || [];

    // Check if the paper exists
    if ((paperResponse.total ?? rows.length) === 0 || rows.length === 0) {
      throw new Error(
        "No paper available for the selected ID. Please check the paperId."
      );
    }

    // Check for duplicate papers within the fetched papers
    const duplicate = rows.find(
      (doc) => doc.userId === userId
    );

    if (duplicate) {
      return { paperId: duplicate.$id, message: "Paper already Attempted." };
    }

    const paper = rows.find(item => item.isOriginal);

    const { tradeId, tradeName, year, questions, quesCount, totalMinutes, title, negativeMarking, visibility, difficultyLevel } = paper;

    const processedQuestions = questions.map((question) => {
      const parsedQuestion = JSON.parse(question);
      parsedQuestion.response = null;
      return JSON.stringify(parsedQuestion);
    });

    const shuffleArray = (array) => {
      for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
      }
      return array;
    };

    const shuffledQuestions = shuffleArray(processedQuestions);

    // Prepare the new paper data
    const newPaperData = {
      tradeId,
      tradeName,
      year,
      quesCount,
      paperId,
      questions: shuffledQuestions,
      userId,
      userName,
      score: null,
      submitted: false,
      totalMinutes,
      title,
      negativeMarking,
      visibility,
      difficultyLevel
    };

    // Create a new document in the new collection
    const response = await database.createRow({
      databaseId,
      tableId: questionPapersCollectionId,
      rowId: ID.unique(),
      data: newPaperData
    });

    return { paperId: response.$id };
  } catch (err) {
    error(err.message);
    return { error: err.message };
  }
};

export default createNewMockTest;
